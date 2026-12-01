// Pakistan CRM & ERP — Server (Express + node:sqlite)
// Copyright © 2026 Pakistan CRM & ERP. All rights reserved.
// Multi-tenant: one SQLite file per company (data/tenants/<companyId>.db).
// Super Admin console, license-key activation, business-type modules, live reports.
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const { master, initMaster, genCompanyId, getTenantDb, createTenant, auditMaster } = require('./db');
const { BUSINESS_TYPES, MODULES, PLANS, PAYMENT_METHODS, PROVINCES, ROLES, ROLE_PERMISSIONS } = require('./config');
const auth = require('./auth');
const lic = require('./license');
const { runReport, toCSV, toXLSX, toPDF } = require('./reports');
const PDFDocument = require('pdfkit');

initMaster();
const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const ok = (res, data) => res.json({ ok: true, ...data });
const fail = (res, status, msg) => res.status(status).json({ error: msg });

// ---------------- Public ----------------
app.get('/api/business-types', (req, res) => {
  res.json(BUSINESS_TYPES.map(t => ({ id: t.id, name: t.name, icon: t.icon, modules: t.modules, invoice: t.invoice })));
});
app.get('/api/plans', (req, res) => {
  res.json(master.prepare('SELECT * FROM plans WHERE active=1').all());
});
app.get('/api/meta', (req, res) => res.json({ payment_methods: PAYMENT_METHODS, provinces: PROVINCES, roles: ROLES }));

// Company registration — Business Type Selection happens here.
// The company starts on the 14-day Trial; Super Admin can generate a license key for it.
app.post('/api/register', (req, res) => {
  const b = req.body || {};
  const type = BUSINESS_TYPES.find(t => t.id === b.business_type);
  if (!type) return fail(res, 400, 'Please select a valid business type');
  if (!b.company_name || !b.owner_name || !b.owner_email || !b.owner_password) {
    return fail(res, 400, 'Company name, owner name, owner email and password are required');
  }
  if (b.owner_password.length < 4) return fail(res, 400, 'Password must be at least 4 characters');
  const emailTaken = master.prepare('SELECT id FROM companies WHERE email=?').get(b.owner_email);
  if (emailTaken) return fail(res, 400, 'A company is already registered with this email');
  const id = genCompanyId();
  const expires = new Date(Date.now() + 14 * 86400000).toISOString();
  master.prepare(`INSERT INTO companies (id,name,business_type,owner_name,email,phone,address,city,province,ntn,strn,plan_id,license_status,license_expires_at,enabled_modules)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, b.company_name, type.id, b.owner_name, b.owner_email, b.phone || '', b.address || '',
    b.city || '', b.province || '', b.ntn || '', b.strn || '', 'trial', 'trial', expires,
    JSON.stringify(type.modules));
  createTenant(id, { name: b.company_name, business_type: type.id, phone: b.phone, address: b.address, city: b.city, province: b.province, ntn: b.ntn, strn: b.strn },
    { name: b.owner_name, email: b.owner_email, password: b.owner_password });
  auditMaster(b.owner_email, 'owner', 'company.register', id, `${b.company_name} (${type.name})`);
  ok(res, { company_id: id, business_type: type.id, trial_expires_at: expires, message: 'Company registered. Trial active for 14 days.' });
});

// Tenant login (company id + email + password)
app.post('/api/login', (req, res) => {
  const { company_id, email, password } = req.body || {};
  if (!company_id || !email || !password) return fail(res, 400, 'Company ID, email and password are required');
  const r = auth.tenantLogin(company_id, email, password);
  if (r.error) return res.status(r.code === 'license_expired' ? 402 : 401).json({ error: r.error, code: r.code });
  const token = auth.signToken({ companyId: company_id, userId: r.user.id, role: r.user.role, name: r.user.name });
  ok(res, { token, user: r.user, company: { id: r.company.id, name: r.company.name, business_type: r.company.business_type } });
});

// Super Admin login — default username "admin", password "admin" (changeable in-app).
app.post('/api/super-admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return fail(res, 400, 'Username and password are required');
  const admin = auth.superAdminLogin(username, password);
  if (!admin) return fail(res, 401, 'Invalid username or password');
  const token = auth.signToken({ role: 'super_admin', adminId: admin.id, username: admin.username, name: admin.name });
  ok(res, { token, admin: { username: admin.username, name: admin.name, email: admin.email } });
});

// ---------------- Super Admin ----------------
const SA = [auth.authRequired, auth.requireSuperAdmin];

app.get('/api/super-admin/stats', SA, (req, res) => {
  const companies = master.prepare('SELECT license_status, COUNT(*) n FROM companies GROUP BY license_status').all();
  const total = master.prepare('SELECT COUNT(*) c FROM companies').get().c;
  const licenses = master.prepare("SELECT status, COUNT(*) n FROM licenses GROUP BY status").all();
  const recent = master.prepare('SELECT * FROM companies ORDER BY created_at DESC LIMIT 10').all();
  ok(res, { total_companies: total, by_status: companies, licenses, recent });
});

app.get('/api/super-admin/companies', SA, (req, res) => {
  const rows = master.prepare('SELECT * FROM companies ORDER BY created_at DESC').all();
  ok(res, { companies: rows.map(c => ({ ...c, enabled_modules: c.enabled_modules ? JSON.parse(c.enabled_modules) : [] })) });
});

app.get('/api/super-admin/companies/:id', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const db = getTenantDb(c.id);
  const counts = {};
  for (const t of ['users', 'customers', 'products', 'sales', 'purchases']) {
    try { counts[t] = db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c; } catch (e) { counts[t] = 0; }
  }
  ok(res, { company: { ...c, enabled_modules: c.enabled_modules ? JSON.parse(c.enabled_modules) : [] }, counts, license: lic.licenseStatus(c) });
});

app.post('/api/super-admin/companies/:id/suspend', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  master.prepare("UPDATE companies SET license_status='suspended', suspended_at=datetime('now'), suspended_reason=? WHERE id=?")
    .run(req.body.reason || '', req.params.id);
  auditMaster(req.auth.username, 'super_admin', 'company.suspend', req.params.id, req.body.reason || '');
  ok(res, { message: 'Company suspended. Data is kept and can be recovered.' });
});

app.post('/api/super-admin/companies/:id/activate', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  master.prepare("UPDATE companies SET license_status='active', suspended_at=NULL, suspended_reason=NULL WHERE id=?").run(req.params.id);
  auditMaster(req.auth.username, 'super_admin', 'company.activate', req.params.id, '');
  ok(res, { message: 'Company re-activated' });
});

app.post('/api/super-admin/companies/:id/extend', SA, (req, res) => {
  const r = lic.extendLicense(req.params.id, req.body.days);
  if (r.error) return fail(res, 400, r.error);
  ok(res, r);
});

app.put('/api/super-admin/companies/:id/modules', SA, (req, res) => {
  const mods = (req.body.modules || []).filter(m => MODULES[m]);
  master.prepare('UPDATE companies SET enabled_modules=? WHERE id=?').run(JSON.stringify(mods), req.params.id);
  auditMaster(req.auth.username, 'super_admin', 'company.modules', req.params.id, mods.join(','));
  ok(res, { modules: mods });
});

app.put('/api/super-admin/companies/:id/plan', SA, (req, res) => {
  const plan = master.prepare('SELECT * FROM plans WHERE id=?').get(req.body.plan_id);
  if (!plan) return fail(res, 400, 'Plan not found');
  master.prepare('UPDATE companies SET plan_id=? WHERE id=?').run(plan.id, req.params.id);
  auditMaster(req.auth.username, 'super_admin', 'company.plan', req.params.id, plan.id);
  ok(res, { plan_id: plan.id });
});

// SUPER ADMIN-ONLY: business/shop name. Clients cannot rename their own shop.
// The name is stored in the master DB and synced to the tenant settings copy,
// so it is what prints on invoices/receipts and shows in the app header.
app.put('/api/super-admin/companies/:id/name', SA, (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return fail(res, 400, 'Name is required');
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  master.prepare('UPDATE companies SET name=? WHERE id=?').run(name, req.params.id);
  const db = getTenantDb(req.params.id);
  db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('company_name',?)").run(name);
  auditMaster(req.auth.username, 'super_admin', 'company.rename', req.params.id, `${c.name} -> ${name}`);
  ok(res, { name });
});

// SUPER ADMIN-ONLY: invoice settings (template, format, layout, header/footer,
// fields shown, tax lines, logo on invoice). Clients get these read-only.
app.put('/api/super-admin/companies/:id/invoice-settings', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const current = c.invoice_settings ? JSON.parse(c.invoice_settings) : {};
  const next = {
    template: req.body.template || current.template || 'standard',
    header_text: req.body.header_text !== undefined ? req.body.header_text : (current.header_text || ''),
    footer_text: req.body.footer_text !== undefined ? req.body.footer_text : (current.footer_text || 'Thank you for your business.'),
    show_tax_lines: req.body.show_tax_lines !== undefined ? !!req.body.show_tax_lines : (current.show_tax_lines !== false),
    show_ntn: req.body.show_ntn !== undefined ? !!req.body.show_ntn : (current.show_ntn !== false),
    show_logo: req.body.show_logo !== undefined ? !!req.body.show_logo : (current.show_logo || false),
    logo_url: req.body.logo_url !== undefined ? req.body.logo_url : (current.logo_url || ''),
    // Default print format for this company (Super Admin sets it; the cashier
    // can still pick A4 or Thermal per print). Must be 'a4' or 'thermal'.
    default_print_format: ['a4', 'thermal'].includes(req.body.default_print_format)
      ? req.body.default_print_format
      : (current.default_print_format || 'a4'),
    fields: req.body.fields || current.fields || ['invoice_no', 'date', 'customer', 'items', 'totals', 'payment'],
  };
  master.prepare('UPDATE companies SET invoice_settings=? WHERE id=?').run(JSON.stringify(next), req.params.id);
  auditMaster(req.auth.username, 'super_admin', 'company.invoice_settings', req.params.id, JSON.stringify(next));
  ok(res, { invoice_settings: next });
});
app.get('/api/super-admin/companies/:id/invoice-settings', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  ok(res, { invoice_settings: c.invoice_settings ? JSON.parse(c.invoice_settings) : {} });
});

// SUPER ADMIN-ONLY: company settings (currency, tax rates, financial year, invoice
// prefix, branding/logo, phone/address/city/province, NTN/STRN). Clients cannot touch these.
app.get('/api/super-admin/companies/:id/settings', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const db = getTenantDb(c.id);
  const settings = {};
  for (const r of db.prepare('SELECT key, value FROM settings').all()) settings[r.key] = r.value;
  ok(res, { company: { id: c.id, name: c.name, phone: c.phone, address: c.address, city: c.city, province: c.province, ntn: c.ntn, strn: c.strn }, settings });
});
app.put('/api/super-admin/companies/:id/settings', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const db = getTenantDb(c.id);
  const set = db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)');
  const tenantKeys = ['currency', 'sales_tax_rate', 'withholding_tax_rate', 'financial_year_start', 'invoice_prefix', 'logo', 'phone', 'address', 'city', 'province', 'ntn', 'strn'];
  for (const k of tenantKeys) if (req.body[k] !== undefined) set.run(k, String(req.body[k]));
  const masterCols = ['phone', 'address', 'city', 'province', 'ntn', 'strn'];
  for (const k of masterCols) if (req.body[k] !== undefined) master.prepare(`UPDATE companies SET ${k}=? WHERE id=?`).run(String(req.body[k]), c.id);
  auditMaster(req.auth.username, 'super_admin', 'company.settings', c.id, Object.keys(req.body).join(','));
  ok(res, { message: 'Company settings updated by Super Admin' });
});

// SUPER ADMIN-ONLY: report templates — which reports a company may run + default range.
app.put('/api/super-admin/companies/:id/report-settings', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const current = c.report_settings ? JSON.parse(c.report_settings) : {};
  const next = {
    enabled_reports: req.body.enabled_reports || current.enabled_reports || ['daily', 'sales', 'purchases', 'profit_loss', 'cash_flow', 'income_expense', 'customer_ledger', 'supplier_ledger', 'outstanding', 'tax', 'inventory', 'employee_performance', 'audit'],
    default_range: req.body.default_range || current.default_range || 'month',
  };
  master.prepare('UPDATE companies SET report_settings=? WHERE id=?').run(JSON.stringify(next), c.id);
  auditMaster(req.auth.username, 'super_admin', 'company.report_settings', c.id, JSON.stringify(next));
  ok(res, { report_settings: next });
});

// SUPER ADMIN-ONLY: role permission matrix for a company.
app.put('/api/super-admin/companies/:id/role-permissions', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const db = getTenantDb(c.id);
  db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('role_permissions',?)").run(JSON.stringify(req.body.permissions || {}));
  auditMaster(req.auth.username, 'super_admin', 'company.role_permissions', c.id, '');
  ok(res, { message: 'Role permissions updated by Super Admin' });
});

// SUPER ADMIN-ONLY: user accounts for a company (clients cannot create logins).
app.get('/api/super-admin/companies/:id/users', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const db = getTenantDb(c.id);
  ok(res, { users: db.prepare('SELECT id,name,email,role,branch_id,active,created_at FROM users ORDER BY id').all() });
});
app.post('/api/super-admin/companies/:id/users', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const b = req.body || {};
  if (!b.name || !b.email || !b.password) return fail(res, 400, 'Name, email and password are required');
  if (!ROLES.includes(b.role) || b.role === 'super_admin') return fail(res, 400, 'Invalid role');
  const db = getTenantDb(c.id);
  const plan = master.prepare('SELECT * FROM plans WHERE id=?').get(c.plan_id);
  if (plan && plan.max_users > 0) {
    const count = db.prepare('SELECT COUNT(*) c FROM users WHERE active=1').get().c;
    if (count >= plan.max_users) return fail(res, 403, `Plan limit reached (${plan.max_users} users). Upgrade the plan first.`);
  }
  const exists = db.prepare('SELECT id FROM users WHERE email=?').get(b.email);
  if (exists) return fail(res, 400, 'A user with this email already exists');
  const hash = bcrypt.hashSync(b.password, 10);
  const r = db.prepare('INSERT INTO users (name,email,password_hash,role,branch_id) VALUES (?,?,?,?,?)')
    .run(b.name, b.email, hash, b.role, b.branch_id || 1);
  auditMaster(req.auth.username, 'super_admin', 'company.user_create', c.id, `${b.email} (${b.role})`);
  ok(res, { id: r.lastInsertRowid });
});
app.post('/api/super-admin/companies/:id/users/:userId/deactivate', SA, (req, res) => {
  const db = getTenantDb(req.params.id);
  db.prepare('UPDATE users SET active=0 WHERE id=?').run(req.params.userId);
  ok(res, { message: 'User deactivated' });
});
app.post('/api/super-admin/companies/:id/users/:userId/activate', SA, (req, res) => {
  const db = getTenantDb(req.params.id);
  db.prepare('UPDATE users SET active=1 WHERE id=?').run(req.params.userId);
  ok(res, { message: 'User activated' });
});

// SUPER ADMIN-ONLY: branches for a company.
app.get('/api/super-admin/companies/:id/branches', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  const db = getTenantDb(c.id);
  ok(res, { branches: db.prepare('SELECT * FROM branches ORDER BY id').all() });
});
app.post('/api/super-admin/companies/:id/branches', SA, (req, res) => {
  const c = master.prepare('SELECT * FROM companies WHERE id=?').get(req.params.id);
  if (!c) return fail(res, 404, 'Company not found');
  if (!req.body.name) return fail(res, 400, 'Branch name is required');
  const db = getTenantDb(c.id);
  const plan = master.prepare('SELECT * FROM plans WHERE id=?').get(c.plan_id);
  if (plan && plan.max_branches > 0) {
    const count = db.prepare('SELECT COUNT(*) c FROM branches').get().c;
    if (count >= plan.max_branches) return fail(res, 403, `Plan limit reached (${plan.max_branches} branches). Upgrade the plan first.`);
  }
  const r = db.prepare('INSERT INTO branches (name,address,city,phone) VALUES (?,?,?,?)')
    .run(req.body.name, req.body.address || '', req.body.city || '', req.body.phone || '');
  ok(res, { id: r.lastInsertRowid });
});

// Plans management
app.get('/api/super-admin/plans', SA, (req, res) => ok(res, { plans: master.prepare('SELECT * FROM plans ORDER BY price_pkr').all() }));
app.post('/api/super-admin/plans', SA, (req, res) => {
  const p = req.body || {};
  if (!p.id || !p.name) return fail(res, 400, 'Plan id and name are required');
  master.prepare('INSERT OR REPLACE INTO plans (id,name,price_pkr,duration_days,max_users,max_branches,modules,active) VALUES (?,?,?,?,?,?,?,?)')
    .run(p.id, p.name, p.price_pkr || 0, p.duration_days || 30, p.max_users || 3, p.max_branches || 1, p.modules || 'core', p.active === undefined ? 1 : p.active);
  ok(res, { message: 'Plan saved' });
});

// License keys — Super Admin only
app.post('/api/super-admin/licenses/generate', SA, (req, res) => {
  const r = lic.generateLicense(req.body.company_id, req.body.plan_id, req.body.duration_days);
  if (r.error) return fail(res, 400, r.error);
  ok(res, r);
});
app.get('/api/super-admin/licenses', SA, (req, res) => ok(res, { licenses: lic.listLicenses() }));
app.post('/api/super-admin/licenses/:id/revoke', SA, (req, res) => {
  const r = lic.revokeLicense(req.params.id, req.body.reason);
  if (r.error) return fail(res, 400, r.error);
  ok(res, r);
});

// Change Super Admin credentials (username and/or password) — saved to master DB.
app.post('/api/super-admin/change-credentials', SA, (req, res) => {
  const r = auth.changeSuperAdminCredentials(req.auth.adminId, req.body.current_password, req.body.new_username, req.body.new_password);
  if (r.error) return fail(res, 400, r.error);
  auditMaster(req.auth.username, 'super_admin', 'admin.credentials_changed', '', '');
  ok(res, { message: 'Admin credentials updated. Use the new username/password next login.' });
});

app.get('/api/super-admin/audit', SA, (req, res) => {
  const rows = master.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 300').all();
  ok(res, { audit: rows });
});

app.get('/api/super-admin/business-types', SA, (req, res) => ok(res, { types: BUSINESS_TYPES, modules: MODULES }));

// ---------------- Tenant (company) routes ----------------
const T = [auth.authRequired, auth.tenantScope];

function getSettings(db) {
  const out = {};
  for (const r of db.prepare('SELECT key, value FROM settings').all()) out[r.key] = r.value;
  return out;
}

app.get('/api/me', T, (req, res) => {
  const type = BUSINESS_TYPES.find(t => t.id === req.company.business_type) || {};
  const settings = getSettings(req.db);
  ok(res, {
    user: { id: req.auth.userId, name: req.auth.name, role: req.auth.role },
    company: { ...req.company, enabled_modules: req.company.enabled_modules ? JSON.parse(req.company.enabled_modules) : [] },
    business_type: type,
    settings,
    report_settings: req.company.report_settings ? JSON.parse(req.company.report_settings) : {},
    license: lic.licenseStatus(req.company),
  });
});

// Change own password / display name (tenant user) — saved to tenant DB.
app.post('/api/profile/change-password', T, (req, res) => {
  const r = auth.changeTenantPassword(req.company.id, req.auth.userId, req.body.current_password, req.body.new_password, req.body.new_name);
  if (r.error) return fail(res, 400, r.error);
  req.db.prepare('INSERT INTO audit_log (actor,action,target,details) VALUES (?,?,?,?)').run(req.auth.name, 'profile.password_changed', '', '');
  ok(res, { message: 'Password updated' });
});

// License status + activation (activation bypasses the expiry lock by design)
app.get('/api/license/status', T, (req, res) => ok(res, { license: lic.licenseStatus(req.company) }));
app.post('/api/license/activate', [auth.authRequired, auth.tenantScopeNoLicense], (req, res) => {
  if (!['owner', 'admin', 'manager'].includes(req.auth.role)) return fail(res, 403, 'Only the owner/admin can activate a license');
  const r = lic.activateLicense(req.company.id, req.body.license_key);
  if (r.error) return fail(res, 400, r.error);
  ok(res, { message: 'License activated', ...r });
});

// Dashboard
app.get('/api/dashboard', T, auth.requireModule('dashboard'), (req, res) => {
  const db = req.db;
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const q = (sql, ...p) => { try { return db.prepare(sql).get(...p); } catch (e) { return {}; } };
  const todaySales = q(`SELECT COUNT(*) n, COALESCE(SUM(total),0) t, COALESCE(SUM(paid),0) p FROM sales WHERE date(date)=?`, today);
  const monthSales = q(`SELECT COUNT(*) n, COALESCE(SUM(total),0) t FROM sales WHERE substr(date,1,7)=?`, month);
  const outstanding = q(`SELECT COALESCE(SUM(balance),0) t FROM customers WHERE balance>0`);
  const payable = q(`SELECT COALESCE(SUM(balance),0) t FROM suppliers WHERE balance>0`);
  const lowStock = q(`SELECT COUNT(*) n FROM products WHERE stock<=low_stock`);
  const expiring = q(`SELECT COUNT(*) n FROM products WHERE expiry_date IS NOT NULL AND expiry_date<>'' AND date(expiry_date) BETWEEN date('now') AND date('now','+30 days')`);
  const stockValue = q(`SELECT COALESCE(SUM(stock*cost),0) t FROM products`);
  const recent = db.prepare(`SELECT s.*, COALESCE(c.name,'Walk-in') customer_name FROM sales s LEFT JOIN customers c ON c.id=s.customer_id ORDER BY s.id DESC LIMIT 8`).all();
  const chart = db.prepare(`SELECT date(date) d, COALESCE(SUM(total),0) total FROM sales WHERE date(date) >= date('now','-13 days') GROUP BY date(date) ORDER BY d`).all();
  const topProducts = db.prepare(`SELECT product_name, SUM(qty) qty, SUM(total) total FROM sale_items GROUP BY product_name ORDER BY total DESC LIMIT 5`).all();
  ok(res, {
    today: { invoices: todaySales.n || 0, total: todaySales.t || 0, collected: todaySales.p || 0 },
    month: { invoices: monthSales.n || 0, total: monthSales.t || 0 },
    outstanding: outstanding.t || 0, payable: payable.t || 0,
    low_stock: lowStock.n || 0, expiring_soon: expiring.n || 0, stock_value: stockValue.t || 0,
    recent_sales: recent, sales_chart: chart, top_products: topProducts,
  });
});

// Branches are read-only for clients (Super Admin manages branches).
// Needed for POS branch selection.
app.get('/api/branches', T, (req, res) => {
  ok(res, { branches: req.db.prepare('SELECT * FROM branches ORDER BY id').all() });
});

// ---- Sales (POS) — real stock decrement, customer balance, payment ledger ----
app.post('/api/sales', T, auth.requireModule('sales'), (req, res) => {
  const db = req.db;
  const b = req.body || {};
  if (!Array.isArray(b.items) || !b.items.length) return fail(res, 400, 'Add at least one item');
  const settings = getSettings(db);
  const taxRate = b.tax_rate !== undefined ? parseFloat(b.tax_rate) : parseFloat(settings.sales_tax_rate || '0');
  let subtotal = 0;
  const items = [];
  for (const it of b.items) {
    const prod = db.prepare('SELECT * FROM products WHERE id=?').get(it.product_id);
    if (!prod) return fail(res, 400, 'Product not found: ' + it.product_id);
    const qty = parseFloat(it.qty || 1);
    if (prod.stock < qty) return fail(res, 400, `Not enough stock for ${prod.name} (have ${prod.stock})`);
    const price = parseFloat(it.price !== undefined ? it.price : prod.price);
    const disc = parseFloat(it.discount || 0);
    const total = qty * price - disc;
    subtotal += total;
    items.push({ product_id: prod.id, product_name: prod.name, qty, price, discount: disc, total, batch_no: prod.batch_no || null, expiry_date: prod.expiry_date || null });
  }
  const discount = parseFloat(b.discount || 0);
  const tax = (subtotal - discount) * taxRate / 100;
  const total = subtotal - discount + tax;
  const paid = parseFloat(b.paid || 0);
  if (paid > total) return fail(res, 400, 'Paid amount cannot exceed total');
  const status = paid >= total ? 'paid' : paid > 0 ? 'part_paid' : 'credit';
  const count = db.prepare('SELECT COUNT(*) c FROM sales').get().c + 1;
  const invoiceNo = (settings.invoice_prefix || 'INV') + '-' + String(count).padStart(5, '0');
  const date = b.date || new Date().toISOString().slice(0, 10);
  try {
    db.exec('BEGIN');
    const r = db.prepare(`INSERT INTO sales (invoice_no,customer_id,branch_id,user_id,date,subtotal,discount,tax,total,paid,payment_method,status,extra)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(invoiceNo, b.customer_id || null, b.branch_id || 1, req.auth.userId, date, subtotal, discount, tax, total, paid, b.payment_method || 'Cash', status, JSON.stringify(b.extra || {}));
    const saleId = r.lastInsertRowid;
    const insItem = db.prepare('INSERT INTO sale_items (sale_id,product_id,product_name,qty,price,discount,total,batch_no,expiry_date) VALUES (?,?,?,?,?,?,?,?,?)');
    const decStock = db.prepare('UPDATE products SET stock=stock-? WHERE id=?');
    for (const it of items) { insItem.run(saleId, it.product_id, it.product_name, it.qty, it.price, it.discount, it.total, it.batch_no, it.expiry_date); decStock.run(it.qty, it.product_id); }
    if (paid > 0) db.prepare(`INSERT INTO payments (type,party_type,party_id,amount,method,direction,ref,date,user_id) VALUES ('sale','customer',?,?,?,?,?,?,?)`)
      .run(b.customer_id || null, paid, b.payment_method || 'Cash', 'in', invoiceNo, date, req.auth.userId);
    if (b.customer_id && total - paid > 0) db.prepare('UPDATE customers SET balance=balance+? WHERE id=?').run(total - paid, b.customer_id);
    db.exec('COMMIT');
    ok(res, { sale_id: saleId, invoice_no: invoiceNo, total, paid, status });
  } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} return fail(res, 500, 'Sale failed: ' + e.message); }
});

// ---- Purchases — real stock increment, supplier balance ----
app.post('/api/purchases', T, auth.requireModule('purchases'), (req, res) => {
  const db = req.db;
  const b = req.body || {};
  if (!Array.isArray(b.items) || !b.items.length) return fail(res, 400, 'Add at least one item');
  let subtotal = 0;
  const items = [];
  for (const it of b.items) {
    const prod = db.prepare('SELECT * FROM products WHERE id=?').get(it.product_id);
    if (!prod) return fail(res, 400, 'Product not found: ' + it.product_id);
    const qty = parseFloat(it.qty || 1);
    const cost = parseFloat(it.cost !== undefined ? it.cost : prod.cost);
    const total = qty * cost;
    subtotal += total;
    items.push({ product_id: prod.id, product_name: prod.name, qty, cost, total, batch_no: it.batch_no || prod.batch_no || null, expiry_date: it.expiry_date || prod.expiry_date || null });
  }
  const discount = parseFloat(b.discount || 0);
  const tax = parseFloat(b.tax || 0);
  const total = subtotal - discount + tax;
  const paid = parseFloat(b.paid || 0);
  const status = paid >= total ? 'paid' : paid > 0 ? 'part_paid' : 'credit';
  const count = db.prepare('SELECT COUNT(*) c FROM purchases').get().c + 1;
  const invoiceNo = 'PUR-' + String(count).padStart(5, '0');
  const date = b.date || new Date().toISOString().slice(0, 10);
  try {
    db.exec('BEGIN');
    const r = db.prepare(`INSERT INTO purchases (invoice_no,supplier_id,branch_id,user_id,date,subtotal,discount,tax,total,paid,payment_method,status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(invoiceNo, b.supplier_id || null, b.branch_id || 1, req.auth.userId, date, subtotal, discount, tax, total, paid, b.payment_method || 'Cash', status);
    const pid = r.lastInsertRowid;
    const insItem = db.prepare('INSERT INTO purchase_items (purchase_id,product_id,product_name,qty,cost,total,batch_no,expiry_date) VALUES (?,?,?,?,?,?,?,?)');
    const incStock = db.prepare('UPDATE products SET stock=stock+?, batch_no=COALESCE(?,batch_no), expiry_date=COALESCE(?,expiry_date) WHERE id=?');
    for (const it of items) { insItem.run(pid, it.product_id, it.product_name, it.qty, it.cost, it.total, it.batch_no, it.expiry_date); incStock.run(it.qty, it.batch_no, it.expiry_date, it.product_id); }
    if (paid > 0) db.prepare(`INSERT INTO payments (type,party_type,party_id,amount,method,direction,ref,date,user_id) VALUES ('purchase','supplier',?,?,?,?,?,?,?)`)
      .run(b.supplier_id || null, paid, b.payment_method || 'Cash', 'out', invoiceNo, date, req.auth.userId);
    if (b.supplier_id && total - paid > 0) db.prepare('UPDATE suppliers SET balance=balance+? WHERE id=?').run(total - paid, b.supplier_id);
    db.exec('COMMIT');
    ok(res, { purchase_id: pid, invoice_no: invoiceNo, total, paid, status });
  } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} return fail(res, 500, 'Purchase failed: ' + e.message); }
});

// Record a payment against a customer/supplier balance (recovery)
app.post('/api/payments/receive', T, auth.requireModule('accounting'), (req, res) => {
  const db = req.db;
  const b = req.body || {};
  const amount = parseFloat(b.amount || 0);
  if (!amount || amount <= 0) return fail(res, 400, 'Enter a valid amount');
  if (!['customer', 'supplier'].includes(b.party_type) || !b.party_id) return fail(res, 400, 'Party is required');
  const date = b.date || new Date().toISOString().slice(0, 10);
  db.prepare(`INSERT INTO payments (type,party_type,party_id,amount,method,direction,ref,date,user_id) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(b.type || 'recovery', b.party_type, b.party_id, amount, b.method || 'Cash', b.direction || 'in', b.ref || '', date, req.auth.userId);
  if (b.party_type === 'customer') db.prepare('UPDATE customers SET balance=balance-? WHERE id=?').run(amount, b.party_id);
  else db.prepare('UPDATE suppliers SET balance=balance-? WHERE id=?').run(amount, b.party_id);
  ok(res, { message: 'Payment recorded' });
});

// Settings are READ-ONLY for clients (GOVERNING RULE: all configuration is Super Admin-only).
// The only thing a client may change is their own UI language preference (English/Urdu toggle).
// Any attempt to change a protected setting is rejected server-side with 403.
app.get('/api/settings', T, (req, res) => ok(res, { settings: getSettings(req.db), read_only: true }));
app.put('/api/settings', T, (req, res) => {
  const protectedFields = ['company_name', 'currency', 'sales_tax_rate', 'withholding_tax_rate', 'financial_year_start', 'invoice_prefix', 'logo', 'phone', 'address', 'city', 'province', 'ntn', 'strn'];
  const attempted = Object.keys(req.body || {}).filter(k => protectedFields.includes(k));
  if (attempted.length) {
    return fail(res, 403, `Only Super Admin can change: ${attempted.join(', ')}. Clients just run the software.`);
  }
  const db = req.db;
  if (req.body.language !== undefined && ['en', 'ur'].includes(req.body.language)) {
    db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('language',?)").run(req.body.language);
  }
  ok(res, { settings: getSettings(db) });
});

// Invoice settings are read-only for clients (set by Super Admin per company).
app.get('/api/invoice-settings', T, (req, res) => {
  ok(res, {
    company_name: req.company.name,
    invoice_settings: req.company.invoice_settings ? JSON.parse(req.company.invoice_settings) : {},
    read_only: true,
  });
});

// Role permissions — GOVERNING RULE: Super Admin-only.
// Clients can only READ their own role's permissions. The matrix lives in the tenant
// settings row and is written only through the Super Admin endpoint below.
app.get('/api/role-permissions', T, (req, res) => {
  const row = req.db.prepare("SELECT value FROM settings WHERE key='role_permissions'").get();
  ok(res, { permissions: row ? JSON.parse(row.value) : ROLE_PERMISSIONS, read_only: true });
});
app.put('/api/role-permissions', T, (req, res) => {
  return fail(res, 403, 'Only Super Admin can change roles and permissions. Clients just run the software.');
});

// ---- Reports (live data) ----
// GOVERNING RULE: Super Admin controls which reports a company may run (report_settings).
function reportAllowed(company, name) {
  if (!company.report_settings) return true;
  try {
    const rs = JSON.parse(company.report_settings);
    if (rs.enabled_reports) return rs.enabled_reports.includes(name);
  } catch (e) { /* fall through */ }
  return true;
}
app.get('/api/reports/:name', T, auth.requireModule('reports'), (req, res) => {
  if (!reportAllowed(req.company, req.params.name)) return fail(res, 403, 'This report is not enabled for your company by Super Admin');
  const report = runReport(req.db, req.params.name, req.query);
  if (!report) return fail(res, 404, 'Unknown report');
  ok(res, { report });
});
app.get('/api/reports/:name/export', T, auth.requireModule('reports'), async (req, res) => {
  if (!reportAllowed(req.company, req.params.name)) return fail(res, 403, 'This report is not enabled for your company by Super Admin');
  const report = runReport(req.db, req.params.name, req.query);
  if (!report) return fail(res, 404, 'Unknown report');
  const fmt = (req.query.format || 'csv').toLowerCase();
  const settings = getSettings(req.db);
  if (fmt === 'xlsx') {
    const buf = await toXLSX(report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.name}.xlsx"`);
    return res.send(buf);
  }
  if (fmt === 'pdf') {
    const buf = await toPDF(report, settings.company_name);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.name}.pdf"`);
    return res.send(buf);
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.name}.csv"`);
  res.send(toCSV(report));
});

// ---- Printable invoice data (A4 + thermal views in the browser) ----
// Returns everything the frontend needs to render/print an invoice:
// company branding (Super Admin controlled), invoice settings (incl. the
// default print format), the sale, its items and the customer.
app.get('/api/sales/:id/invoice', T, auth.requireModule('sales'), (req, res) => {
  const db = req.db;
  const sale = db.prepare('SELECT * FROM sales WHERE id=?').get(req.params.id);
  if (!sale) return fail(res, 404, 'Sale not found');
  const items = db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(sale.id);
  const customer = sale.customer_id ? db.prepare('SELECT * FROM customers WHERE id=?').get(sale.customer_id) : null;
  const settings = getSettings(db);
  const inv = req.company.invoice_settings ? JSON.parse(req.company.invoice_settings) : {};
  ok(res, {
    company: {
      name: req.company.name,
      phone: settings.phone || req.company.phone || '',
      address: settings.address || req.company.address || '',
      city: settings.city || req.company.city || '',
      province: settings.province || req.company.province || '',
      ntn: settings.ntn || req.company.ntn || '',
      strn: settings.strn || req.company.strn || '',
      logo: settings.logo || '',
    },
    invoice_settings: inv,
    default_print_format: inv.default_print_format || 'a4',
    sale, items, customer,
  });
});

// ---- Professional PDF invoice ----
app.get('/api/sales/:id/invoice.pdf', T, auth.requireModule('sales'), async (req, res) => {
  const db = req.db;
  const sale = db.prepare('SELECT * FROM sales WHERE id=?').get(req.params.id);
  if (!sale) return fail(res, 404, 'Sale not found');
  const items = db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(sale.id);
  const customer = sale.customer_id ? db.prepare('SELECT * FROM customers WHERE id=?').get(sale.customer_id) : null;
  const settings = getSettings(db);
  // Invoice branding comes from the MASTER record — Super Admin controls the
  // business name and invoice settings; clients cannot change them.
  const inv = req.company.invoice_settings ? JSON.parse(req.company.invoice_settings) : {};
  const companyName = req.company.name;
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="invoice-${sale.invoice_no}.pdf"`);
  doc.pipe(res);
  doc.fontSize(20).fillColor('#0b2a4a').text(companyName);
  if (inv.header_text) doc.fontSize(10).fillColor('#0891b2').text(inv.header_text);
  doc.fontSize(10).fillColor('#555555')
    .text(`${settings.address || ''} ${settings.city || ''} ${settings.province || ''}`)
    .text(`Phone: ${settings.phone || ''}${inv.show_ntn !== false ? `   NTN: ${settings.ntn || '-'}   STRN: ${settings.strn || '-'}` : ''}`);
  doc.moveDown();
  doc.fontSize(16).fillColor('#0891b2').text('TAX INVOICE');
  doc.fontSize(11).fillColor('#111111')
    .text(`Invoice: ${sale.invoice_no}`)
    .text(`Date: ${sale.date}`)
    .text(`Customer: ${customer ? customer.name : 'Walk-in'}${customer && customer.phone ? ' — ' + customer.phone : ''}`)
    .text(`Payment: ${sale.payment_method}   Status: ${sale.status}`);
  doc.moveDown();
  let y = doc.y;
  doc.fontSize(10).fillColor('#ffffff');
  ['Item', 'Qty', 'Price', 'Disc.', 'Total'].forEach((h, i) => doc.rect(50 + [0, 260, 310, 370, 430][i], y, [260, 50, 60, 60, 90][i], 18).fill('#0b2a4a'));
  ['Item', 'Qty', 'Price', 'Disc.', 'Total'].forEach((h, i) => doc.fillColor('#ffffff').text(h, 52 + [0, 260, 310, 370, 430][i], y + 4));
  y += 18; doc.fillColor('#111111');
  for (const it of items) {
    doc.text(it.product_name, 52, y + 3, { width: 255 });
    doc.text(String(it.qty), 312, y + 3);
    doc.text(Number(it.price).toFixed(2), 362, y + 3);
    doc.text(Number(it.discount).toFixed(2), 422, y + 3);
    doc.text(Number(it.total).toFixed(2), 482, y + 3);
    y += 18;
  }
  y += 6;
  doc.fontSize(11)
    .text(`Subtotal: PKR ${Number(sale.subtotal).toFixed(2)}`, 350, y); y += 16;
  doc.text(`Discount: PKR ${Number(sale.discount).toFixed(2)}`, 350, y); y += 16;
  if (inv.show_tax_lines !== false) { doc.text(`Sales Tax: PKR ${Number(sale.tax).toFixed(2)}`, 350, y); y += 16; }
  doc.fontSize(13).fillColor('#0b2a4a').text(`Total: PKR ${Number(sale.total).toFixed(2)}`, 350, y); y += 20;
  doc.fontSize(11).fillColor('#111111').text(`Paid: PKR ${Number(sale.paid).toFixed(2)}   Balance: PKR ${Number(sale.total - sale.paid).toFixed(2)}`, 350, y);
  doc.moveDown(2);
  doc.fontSize(9).fillColor('#777777').text(inv.footer_text || 'Thank you for your business. — Generated by Pakistan CRM & ERP');
  doc.end();
});

// ---- Demo data (clearly labelled) ----
function seedDemo(db) {
  const today = new Date().toISOString().slice(0, 10);
  const products = [
    ['Paracetamol 500mg', 'MED-001', 'Panadol', 8, 12, 120], ['Amoxicillin 250mg', 'MED-002', 'Antibiotic', 45, 65, 80],
    ['Basmati Rice 5kg', 'GR-001', 'Grocery', 950, 1150, 50], ['Cooking Oil 1L', 'GR-002', 'Grocery', 520, 620, 40],
    ['Samsung Galaxy A15', 'MB-001', 'Mobile', 42000, 48500, 10], ['LED Bulb 12W', 'EL-001', 'Electronics', 180, 250, 200],
  ];
  const insP = db.prepare('INSERT INTO products (name,sku,category,cost,price,stock,low_stock) VALUES (?,?,?,?,?,?,5)');
  for (const p of products) insP.run(...p);
  const insC = db.prepare("INSERT INTO customers (name,phone,city,province) VALUES (?,?,?,?)");
  insC.run('Ahmed Ali', '03001234567', 'Sukkur', 'Sindh');
  insC.run('Bilal Ahmed', '03219876543', 'Karachi', 'Sindh');
  insC.run('Fatima Khan', '03335554444', 'Lahore', 'Punjab');
  const insS = db.prepare("INSERT INTO suppliers (name,phone,city) VALUES (?,?,?)");
  insS.run('Sukkur Traders', '03001112222', 'Sukkur');
  insS.run('Karachi Wholesale', '03223334444', 'Karachi');
  const insE = db.prepare("INSERT INTO employees (name,role,phone,salary,joining_date) VALUES (?,?,?,?,?)");
  insE.run('Usman Ghani', 'salesman', '03009998888', 45000, today);
  insE.run('Ayesha Siddiqui', 'accountant', '03007776666', 60000, today);
  db.prepare("INSERT INTO expenses (title,category,amount,date) VALUES ('Shop Rent','Rent',25000,?)").run(today);
  db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('demo_data','1')").run();
}
app.post('/api/seed-demo', T, (req, res) => {
  if (!['owner', 'admin'].includes(req.auth.role)) return fail(res, 403, 'Only owner/admin');
  const settings = getSettings(req.db);
  if (settings.demo_data === '1') return fail(res, 400, 'Demo data is already loaded');
  seedDemo(req.db);
  ok(res, { message: 'Demo data loaded (labelled DEMO — clear it from Settings before going live)' });
});
app.post('/api/clear-demo', T, (req, res) => {
  if (!['owner', 'admin'].includes(req.auth.role)) return fail(res, 403, 'Only owner/admin');
  const db = req.db;
  for (const t of ['sale_items', 'sales', 'purchase_items', 'purchases', 'payments', 'customers', 'suppliers', 'products', 'employees', 'expenses', 'prescriptions', 'vehicles', 'service_records', 'patients', 'appointments', 'lab_tests', 'properties', 'courses', 'bookings', 'shipments', 'projects', 'service_jobs', 'work_orders', 'restaurant_tables']) {
    db.prepare(`DELETE FROM ${t}`).run();
  }
  db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('demo_data','0')").run();
  ok(res, { message: 'All demo/company data cleared. Your users, branches and settings are kept.' });
});

// ---- Generic CRUD (whitelisted entities only — no fake endpoints) ----
const ENTITIES = {
  customers: { table: 'customers', module: 'customers', cols: ['name', 'phone', 'email', 'address', 'city', 'province', 'ntn', 'balance', 'loyalty_points', 'extra'] },
  suppliers: { table: 'suppliers', module: 'suppliers', cols: ['name', 'phone', 'email', 'address', 'city', 'province', 'ntn', 'balance'] },
  products: { table: 'products', module: 'products', cols: ['name', 'sku', 'barcode', 'category', 'cost', 'price', 'stock', 'low_stock', 'batch_no', 'expiry_date', 'extra'] },
  employees: { table: 'employees', module: 'employees', cols: ['name', 'role', 'phone', 'email', 'salary', 'joining_date', 'branch_id', 'active'] },
  expenses: { table: 'expenses', module: 'accounting', cols: ['title', 'category', 'amount', 'date', 'branch_id', 'user_id', 'note'] },
  prescriptions: { table: 'prescriptions', module: 'pharmacy', cols: ['patient_name', 'doctor_name', 'medicines', 'date', 'sale_id'] },
  vehicles: { table: 'vehicles', module: 'vehicles', cols: ['make', 'model', 'year', 'chassis_no', 'engine_no', 'color', 'registration_no', 'price', 'status', 'customer_id'] },
  service_records: { table: 'service_records', module: 'workshop', cols: ['vehicle_id', 'customer_id', 'service_type', 'description', 'cost', 'date', 'status'] },
  patients: { table: 'patients', module: 'patients', cols: ['name', 'age', 'gender', 'blood_group', 'phone', 'address', 'history'] },
  appointments: { table: 'appointments', module: 'appointments', cols: ['patient_id', 'doctor_name', 'date', 'time', 'reason', 'status'] },
  lab_tests: { table: 'lab_tests', module: 'laboratory', cols: ['patient_id', 'test_name', 'result', 'date', 'status'] },
  properties: { table: 'properties', module: 'properties', cols: ['title', 'type', 'location', 'area', 'price', 'status', 'owner_name'] },
  courses: { table: 'courses', module: 'courses', cols: ['name', 'duration', 'fee', 'teacher', 'students'] },
  bookings: { table: 'bookings', module: 'bookings', cols: ['customer_name', 'service', 'destination', 'travel_date', 'amount', 'status'] },
  shipments: { table: 'shipments', module: 'shipments', cols: ['tracking_no', 'sender', 'receiver', 'origin', 'destination', 'weight', 'amount', 'status'] },
  projects: { table: 'projects', module: 'projects', cols: ['name', 'client', 'location', 'budget', 'spent', 'status', 'start_date', 'end_date'] },
  service_jobs: { table: 'service_jobs', module: 'service_jobs', cols: ['customer_name', 'service_type', 'description', 'amount', 'status', 'date'] },
  work_orders: { table: 'work_orders', module: 'work_orders', cols: ['product_name', 'qty', 'status', 'start_date', 'end_date'] },
  restaurant_tables: { table: 'restaurant_tables', module: 'restaurant', cols: ['name', 'seats', 'status'] },
  payments: { table: 'payments', module: 'accounting', cols: ['type', 'party_type', 'party_id', 'amount', 'method', 'direction', 'ref', 'date', 'user_id'] },
};

function entityGuard(entity) {
  const def = ENTITIES[entity];
  if (!def) return null;
  return def;
}

app.get('/api/:entity', T, (req, res) => {
  const def = entityGuard(req.params.entity);
  if (!def) return fail(res, 404, 'Unknown module');
  const mw = auth.requireModule(def.module);
  return mw(req, res, () => {
    const q = (req.query.q || '').trim();
    const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);
    const offset = parseInt(req.query.offset || '0', 10);
    let rows;
    if (q) {
      const cols = def.cols.filter(c => !['extra'].includes(c)).slice(0, 4);
      const where = cols.map(c => `CAST(${c} AS TEXT) LIKE ?`).join(' OR ');
      rows = req.db.prepare(`SELECT * FROM ${def.table} WHERE (${where}) ORDER BY id DESC LIMIT ? OFFSET ?`).all(...cols.map(() => '%' + q + '%'), limit, offset);
    } else {
      rows = req.db.prepare(`SELECT * FROM ${def.table} ORDER BY id DESC LIMIT ? OFFSET ?`).all(limit, offset);
    }
    const total = req.db.prepare(`SELECT COUNT(*) c FROM ${def.table}`).get().c;
    ok(res, { rows, total });
  });
});

app.get('/api/:entity/:id', T, (req, res) => {
  const def = entityGuard(req.params.entity);
  if (!def) return fail(res, 404, 'Unknown module');
  const row = req.db.prepare(`SELECT * FROM ${def.table} WHERE id=?`).get(req.params.id);
  if (!row) return fail(res, 404, 'Not found');
  ok(res, { row });
});

app.post('/api/:entity', T, (req, res) => {
  const def = entityGuard(req.params.entity);
  if (!def) return fail(res, 404, 'Unknown module');
  const mw = auth.requireModule(def.module);
  return mw(req, res, () => {
    const body = req.body || {};
    const cols = def.cols.filter(c => body[c] !== undefined);
    if (!cols.length) return fail(res, 400, 'No valid fields provided');
    const vals = cols.map(c => typeof body[c] === 'object' ? JSON.stringify(body[c]) : body[c]);
    const r = req.db.prepare(`INSERT INTO ${def.table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...vals);
    req.db.prepare('INSERT INTO audit_log (actor,action,target,details) VALUES (?,?,?,?)').run(req.auth.name, def.table + '.create', String(r.lastInsertRowid), '');
    ok(res, { id: r.lastInsertRowid });
  });
});

app.put('/api/:entity/:id', T, (req, res) => {
  const def = entityGuard(req.params.entity);
  if (!def) return fail(res, 404, 'Unknown module');
  const mw = auth.requireModule(def.module);
  return mw(req, res, () => {
    const body = req.body || {};
    const cols = def.cols.filter(c => body[c] !== undefined);
    if (!cols.length) return fail(res, 400, 'No valid fields provided');
    const vals = cols.map(c => typeof body[c] === 'object' ? JSON.stringify(body[c]) : body[c]);
    req.db.prepare(`UPDATE ${def.table} SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).run(...vals, req.params.id);
    ok(res, { message: 'Updated' });
  });
});

app.delete('/api/:entity/:id', T, (req, res) => {
  const def = entityGuard(req.params.entity);
  if (!def) return fail(res, 404, 'Unknown module');
  if (!['owner', 'admin', 'manager'].includes(req.auth.role)) return fail(res, 403, 'Only owner/admin/manager can delete');
  req.db.prepare(`DELETE FROM ${def.table} WHERE id=?`).run(req.params.id);
  ok(res, { message: 'Deleted' });
});

// SPA fallback (Express 5 / path-to-regexp v8 needs a regex, not '*')
app.get(/.*/, (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

const PORT = process.env.PORT || 8080;
// Bind loopback only by default: the desktop app window loads
// http://127.0.0.1:<port>/, so the server never needs the network. This avoids
// the Windows Firewall "allow network access" prompt on first run and removes
// any IPv6/dual-stack ambiguity for the local health check.
// On hosted deploys (e.g. Render) set HOST=0.0.0.0 so the platform's
// reverse proxy can reach the server.
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`Pakistan CRM & ERP running on http://${HOST}:${PORT}`);
  console.log('Super Admin: username "admin" / password "admin" (change in Super Admin Settings)');
});
