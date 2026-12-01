// Pakistan CRM & ERP — License key system
// Format: XXXX-XXXX-XXXX-XXXX (unique, one key per license).
// Keys are generated ONLY by Super Admin, bound to one company + one plan + a duration.
// Activation is validated server-side: key must exist, belong to that company,
// not be used by another company, not be revoked, and not be past the activation deadline.
// On activation the duration clock starts; on expiry the client app locks until a new key is pasted.
const { master, genLicenseKey, auditMaster } = require('./db');

const ACTIVATION_WINDOW_DAYS = 90; // a generated key must be activated within 90 days

function computeStatus(lic) {
  if (lic.status === 'revoked') return 'revoked';
  if (lic.status === 'used') {
    if (lic.expires_at && new Date(lic.expires_at) < new Date()) return 'expired';
    return 'used';
  }
  if (lic.valid_until && new Date(lic.valid_until) < new Date()) return 'expired';
  return 'generated'; // generated but not yet used
}

// Super Admin: generate a key for a company + plan + duration.
// durationDays may be any custom number (e.g. 90 = 3 months, 180 = 6 months,
// 365 = 1 year) or the string 'lifetime' — a Lifetime key never expires:
// its duration_days and expires_at stay NULL, and the expiry checks below
// (which only fire when an expiry date exists) never lock the company.
// A Lifetime key must still be activated within the 90-day window, and
// Super Admin can still revoke/suspend it at any time.
function generateLicense(companyId, planId, durationDays) {
  const company = master.prepare('SELECT * FROM companies WHERE id=?').get(companyId);
  if (!company) return { error: 'Company not found' };
  const plan = master.prepare('SELECT * FROM plans WHERE id=?').get(planId);
  if (!plan) return { error: 'Plan not found' };
  const isLifetime = durationDays === 'lifetime' || durationDays === 'Lifetime' || durationDays === null;
  const days = isLifetime ? null : parseInt(durationDays, 10);
  if (!isLifetime && (!days || days < 1 || days > 3650)) return { error: 'Duration must be 1–3650 days, or Lifetime' };
  let key = genLicenseKey();
  let tries = 0;
  while (master.prepare('SELECT id FROM licenses WHERE license_key=?').get(key) && tries++ < 10) key = genLicenseKey();
  const validUntil = new Date(Date.now() + ACTIVATION_WINDOW_DAYS * 86400000).toISOString();
  const r = master.prepare(
    'INSERT INTO licenses (company_id, license_key, plan_id, duration_days, status, valid_until) VALUES (?,?,?,?,?,?)'
  ).run(companyId, key, planId, days, 'generated', validUntil);
  auditMaster('super_admin', 'super_admin', 'license.generate', companyId, `Key ${key} for plan ${planId}, ${isLifetime ? 'Lifetime' : days + ' days'}`);
  return { ok: true, license: { id: r.lastInsertRowid, license_key: key, company_id: companyId, plan_id: planId, duration_days: days, is_lifetime: isLifetime, status: 'generated', valid_until: validUntil } };
}

// Client: paste a key to activate. Server-side validation only.
function activateLicense(companyId, rawKey) {
  const key = String(rawKey || '').trim().toUpperCase();
  if (!key) return { error: 'Please paste a license key' };
  const lic = master.prepare('SELECT * FROM licenses WHERE license_key=?').get(key);
  if (!lic) return { error: 'Invalid license key' };
  if (lic.company_id !== companyId) return { error: 'This key belongs to another company' };
  if (lic.status === 'revoked') return { error: 'This license key has been revoked by Super Admin' };
  if (lic.status === 'used') return { error: 'This license key has already been used' };
  if (lic.valid_until && new Date(lic.valid_until) < new Date()) return { error: 'This license key has expired (activation deadline passed)' };
  const now = new Date();
  // Lifetime keys (duration_days NULL) never expire: expires stays NULL and
  // the company license_expires_at is cleared to NULL. The expiry checks in
  // auth.js only fire when an expiry date exists, so Lifetime never locks.
  const isLifetime = lic.duration_days === null || lic.duration_days === undefined;
  const expires = isLifetime ? null : new Date(now.getTime() + lic.duration_days * 86400000);
  master.prepare("UPDATE licenses SET status='used', activated_at=?, expires_at=? WHERE id=?")
    .run(now.toISOString(), expires ? expires.toISOString() : null, lic.id);
  master.prepare("UPDATE companies SET plan_id=?, license_key=?, license_status='active', license_expires_at=?, suspended_at=NULL, suspended_reason=NULL WHERE id=?")
    .run(lic.plan_id, key, expires ? expires.toISOString() : null, companyId);
  auditMaster(companyId, 'owner', 'license.activate', companyId, `Key ${key} activated, plan ${lic.plan_id}, ${isLifetime ? 'Lifetime' : lic.duration_days + ' days'}`);
  return { ok: true, plan_id: lic.plan_id, duration_days: lic.duration_days, is_lifetime: isLifetime, expires_at: expires ? expires.toISOString() : null };
}

// License status for dashboard/settings: plan, expiry, days remaining.
// is_lifetime is true when the company runs on an active Lifetime license
// (active status + a license key + no expiry date). The dashboard shows
// "Lifetime" instead of an expiry date / days remaining for these.
function licenseStatus(company) {
  const plan = master.prepare('SELECT * FROM plans WHERE id=?').get(company.plan_id);
  const isLifetime = company.license_status === 'active' && !company.license_expires_at && !!company.license_key;
  let daysRemaining = null;
  if (company.license_expires_at) {
    daysRemaining = Math.ceil((new Date(company.license_expires_at) - new Date()) / 86400000);
  }
  return {
    company_id: company.id,
    plan_id: company.plan_id,
    plan_name: plan ? plan.name : company.plan_id,
    license_status: company.license_status,
    license_key: company.license_key || null,
    expires_at: company.license_expires_at || null,
    days_remaining: daysRemaining,
    is_lifetime: isLifetime,
    expired: daysRemaining !== null && daysRemaining < 0,
  };
}

// Super Admin: revoke a key (a used key's company license is also suspended, data stays intact).
function revokeLicense(licenseId, reason) {
  const lic = master.prepare('SELECT * FROM licenses WHERE id=?').get(licenseId);
  if (!lic) return { error: 'License not found' };
  master.prepare("UPDATE licenses SET status='revoked', revoked_at=datetime('now'), revoked_reason=? WHERE id=?")
    .run(reason || '', licenseId);
  if (lic.status === 'used') {
    master.prepare("UPDATE companies SET license_status='suspended', suspended_reason=? WHERE id=?")
      .run('License revoked by Super Admin', lic.company_id);
  }
  auditMaster('super_admin', 'super_admin', 'license.revoke', lic.company_id, `Key ${lic.license_key} revoked. ${reason || ''}`);
  return { ok: true };
}

// Super Admin: extend a company's license by N days (also updates its used key's expiry).
// A Lifetime license never expires, so extending it is refused — it would
// otherwise silently convert Lifetime into a timed license.
function extendLicense(companyId, days) {
  const company = master.prepare('SELECT * FROM companies WHERE id=?').get(companyId);
  if (!company) return { error: 'Company not found' };
  if (company.license_status === 'active' && !company.license_expires_at && company.license_key) {
    return { error: 'This is a Lifetime license — it never expires, so there is nothing to extend. Use Revoke to end it.' };
  }
  const d = parseInt(days, 10);
  if (!d || d < 1) return { error: 'Days must be at least 1' };
  const base = company.license_expires_at && new Date(company.license_expires_at) > new Date()
    ? new Date(company.license_expires_at) : new Date();
  const expires = new Date(base.getTime() + d * 86400000);
  master.prepare("UPDATE companies SET license_status='active', license_expires_at=?, suspended_at=NULL, suspended_reason=NULL WHERE id=?")
    .run(expires.toISOString(), companyId);
  if (company.license_key) {
    master.prepare('UPDATE licenses SET expires_at=? WHERE license_key=?').run(expires.toISOString(), company.license_key);
  }
  auditMaster('super_admin', 'super_admin', 'license.extend', companyId, `Extended by ${d} days, now expires ${expires.toISOString()}`);
  return { ok: true, expires_at: expires.toISOString() };
}

function listLicenses() {
  const rows = master.prepare(`
    SELECT l.*, c.name AS company_name FROM licenses l
    LEFT JOIN companies c ON c.id = l.company_id ORDER BY l.id DESC`).all();
  return rows.map(r => ({ ...r, computed_status: computeStatus(r) }));
}

module.exports = { generateLicense, activateLicense, licenseStatus, revokeLicense, extendLicense, listLicenses };
