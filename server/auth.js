// Pakistan CRM & ERP — Auth (JWT + bcrypt, role & tenant enforcement)
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { master, getTenantDb } = require('./db');
const { ROLE_PERMISSIONS } = require('./config');

const JWT_SECRET = process.env.JWT_SECRET || 'pakcrm-erp-secret-change-in-production';
const JWT_EXPIRES = '12h';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

// Super Admin login: username OR email + password
function superAdminLogin(identifier, password) {
  const row = master.prepare('SELECT * FROM super_admins WHERE username=? OR email=?').get(identifier, identifier);
  if (!row) return null;
  if (!bcrypt.compareSync(password, row.password_hash)) return null;
  return { id: row.id, username: row.username, name: row.name, email: row.email, role: 'super_admin' };
}

// Change Super Admin username and/or password. Returns {ok} or {error}.
function changeSuperAdminCredentials(adminId, currentPassword, newUsername, newPassword) {
  const row = master.prepare('SELECT * FROM super_admins WHERE id=?').get(adminId);
  if (!row) return { error: 'Admin not found' };
  if (!bcrypt.compareSync(currentPassword, row.password_hash)) return { error: 'Current password is wrong' };
  if (newUsername && newUsername !== row.username) {
    const taken = master.prepare('SELECT id FROM super_admins WHERE username=?').get(newUsername);
    if (taken) return { error: 'Username already taken' };
    master.prepare('UPDATE super_admins SET username=? WHERE id=?').run(newUsername, adminId);
  }
  if (newPassword) {
    if (newPassword.length < 4) return { error: 'New password must be at least 4 characters' };
    master.prepare('UPDATE super_admins SET password_hash=? WHERE id=?')
      .run(bcrypt.hashSync(newPassword, 10), adminId);
  }
  return { ok: true };
}

// Tenant user login. Enforces license status: suspended/expired companies cannot log in (data stays intact).
// Returns {error, code:'license_expired'} when the license/trial has expired — the client
// then sees the "Activate License" screen and can paste a new key.
function tenantLogin(companyId, email, password) {
  const company = master.prepare('SELECT * FROM companies WHERE id=?').get(companyId);
  if (!company) return { error: 'Company not found' };
  if (company.license_status === 'suspended') return { error: 'This account is suspended. Contact Super Admin.' };
  if (company.license_expires_at && new Date(company.license_expires_at) < new Date()) {
    return { error: 'License expired. Paste a new license key to reactivate.', code: 'license_expired' };
  }
  const db = getTenantDb(companyId);
  const user = db.prepare('SELECT * FROM users WHERE email=? AND active=1').get(email);
  if (!user) return { error: 'Invalid email or password' };
  if (!bcrypt.compareSync(password, user.password_hash)) return { error: 'Invalid email or password' };
  return { user: { id: user.id, name: user.name, email: user.email, role: user.role, branch_id: user.branch_id }, company };
}

// Change a tenant user's own password (and display name). Saves to the tenant DB.
function changeTenantPassword(companyId, userId, currentPassword, newPassword, newName) {
  const db = getTenantDb(companyId);
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
  if (!user) return { error: 'User not found' };
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) return { error: 'Current password is wrong' };
  if (newPassword) {
    if (newPassword.length < 4) return { error: 'New password must be at least 4 characters' };
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(newPassword, 10), userId);
  }
  if (newName) db.prepare('UPDATE users SET name=? WHERE id=?').run(newName, userId);
  return { ok: true };
}

// ---- Express middleware ----
function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Login required' });
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }
}

function requireSuperAdmin(req, res, next) {
  if (req.auth && req.auth.role === 'super_admin') return next();
  return res.status(403).json({ error: 'Super Admin only' });
}

// Tenant scope: every tenant request runs against the company in the JWT —
// never against a company id from the request body/query. This is the isolation guarantee.
// Expired licenses lock the app (402 + code license_expired) — data stays safe.
function tenantScope(req, res, next) {
  if (!req.auth || !req.auth.companyId) return res.status(403).json({ error: 'Company login required' });
  const company = master.prepare('SELECT * FROM companies WHERE id=?').get(req.auth.companyId);
  if (!company) return res.status(403).json({ error: 'Company not found' });
  if (company.license_status === 'suspended') return res.status(403).json({ error: 'Account suspended' });
  if (company.license_expires_at && new Date(company.license_expires_at) < new Date()) {
    return res.status(402).json({ error: 'License expired. Paste a new license key to reactivate.', code: 'license_expired' });
  }
  req.company = company;
  req.db = getTenantDb(company.id);
  next();
}

// Same as tenantScope but does NOT block on an expired license — used only by the
// license activation route, so a locked company can still paste a new key.
function tenantScopeNoLicense(req, res, next) {
  if (!req.auth || !req.auth.companyId) return res.status(403).json({ error: 'Company login required' });
  const company = master.prepare('SELECT * FROM companies WHERE id=?').get(req.auth.companyId);
  if (!company) return res.status(403).json({ error: 'Company not found' });
  if (company.license_status === 'suspended') return res.status(403).json({ error: 'Account suspended' });
  req.company = company;
  req.db = getTenantDb(company.id);
  next();
}

// Permission check: role must be allowed for this module (per ROLE_PERMISSIONS, overridable per company in settings 'role_permissions')
function canAccess(role, moduleId, db) {
  if (role === 'super_admin' || role === 'admin' || role === 'owner') return true;
  let perms = ROLE_PERMISSIONS[role] || [];
  if (db) {
    const row = db.prepare("SELECT value FROM settings WHERE key='role_permissions'").get();
    if (row) {
      try {
        const custom = JSON.parse(row.value);
        if (custom[role]) perms = custom[role];
      } catch (e) { /* keep defaults */ }
    }
  }
  return perms.includes('*') || perms.includes(moduleId);
}

function requireModule(moduleId) {
  return (req, res, next) => {
    const company = req.company;
    const enabled = company.enabled_modules ? JSON.parse(company.enabled_modules) : [];
    if (!enabled.includes(moduleId)) return res.status(403).json({ error: 'Module not enabled for your business type' });
    if (!canAccess(req.auth.role, moduleId, req.db)) return res.status(403).json({ error: 'Your role cannot access this module' });
    next();
  };
}

module.exports = { signToken, superAdminLogin, changeSuperAdminCredentials, tenantLogin, changeTenantPassword, authRequired, requireSuperAdmin, tenantScope, tenantScopeNoLicense, requireModule, canAccess };
