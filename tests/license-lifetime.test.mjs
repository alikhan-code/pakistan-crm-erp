// Lifetime license verification: generate/activate a Lifetime key, confirm it
// never expires and never locks the app, confirm revoke/suspend still works,
// and confirm a normal timed key still behaves as before (regression).
const BASE = 'http://localhost:8095';
let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, extra); }
}
async function req(method, path, token, body) {
  const r = await fetch(BASE + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: r.status, json, text };
}

(async () => {
  let r = await req('POST', '/api/super-admin/login', null, { username: 'admin', password: 'admin' });
  check('SA login', r.status === 200 && r.json.token, JSON.stringify(r.json));
  const sa = r.json.token;

  // --- Company A: Lifetime ---
  r = await req('POST', '/api/register', null, { company_name: 'Lifetime Test Store', business_type: 'supermarket', owner_name: 'Laila', owner_email: 'laila@life.pk', owner_password: 'owner123', city: 'Sukkur', province: 'Sindh', phone: '03001234567' });
  check('register company A', r.status === 200 && r.json.company_id, JSON.stringify(r.json));
  const compA = r.json.company_id;
  r = await req('POST', '/api/login', null, { company_id: compA, email: 'laila@life.pk', password: 'owner123' });
  check('tenant A login (trial)', r.status === 200 && r.json.token, JSON.stringify(r.json));
  const tokA = r.json.token;

  console.log('== generate Lifetime key ==');
  r = await req('POST', '/api/super-admin/licenses/generate', sa, { company_id: compA, plan_id: 'professional', duration_days: 'lifetime' });
  check('generate lifetime key', r.status === 200 && r.json.license?.is_lifetime === true && r.json.license?.duration_days === null, JSON.stringify(r.json));
  const lifeKey = r.json.license.license_key;
  check('key format XXXX-XXXX-XXXX-XXXX', /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(lifeKey), lifeKey);
  r = await req('POST', '/api/super-admin/licenses/generate', sa, { company_id: compA, plan_id: 'professional', duration_days: 0 });
  check('duration 0 rejected', r.status === 400, 'status=' + r.status);
  r = await req('POST', '/api/super-admin/licenses/generate', sa, { company_id: compA, plan_id: 'professional', duration_days: 'bogus' });
  check('duration "bogus" rejected', r.status === 400, 'status=' + r.status);

  console.log('== activate Lifetime key ==');
  r = await req('POST', '/api/license/activate', tokA, { license_key: lifeKey });
  check('activate lifetime key', r.status === 200 && r.json.is_lifetime === true && r.json.expires_at === null, JSON.stringify(r.json));
  r = await req('GET', '/api/license/status', tokA);
  check('status: is_lifetime true', r.json.license?.is_lifetime === true, JSON.stringify(r.json.license));
  check('status: expires_at null', r.json.license?.expires_at === null, JSON.stringify(r.json.license));
  check('status: days_remaining null, not expired', r.json.license?.days_remaining === null && r.json.license?.expired === false, JSON.stringify(r.json.license));

  console.log('== Lifetime never locks the app ==');
  r = await req('POST', '/api/login', null, { company_id: compA, email: 'laila@life.pk', password: 'owner123' });
  check('tenant login works after lifetime activation', r.status === 200 && r.json.token, JSON.stringify(r.json));
  r = await req('GET', '/api/dashboard', tokA);
  check('dashboard API works (no 402 lock)', r.status === 200, 'status=' + r.status);

  console.log('== extend refused on Lifetime ==');
  r = await req('POST', `/api/super-admin/companies/${compA}/extend`, sa, { days: 30 });
  check('extend lifetime rejected', r.status === 400, 'status=' + r.status + ' ' + JSON.stringify(r.json));

  console.log('== timed key regression (company B) ==');
  r = await req('POST', '/api/register', null, { company_name: 'Timed Test Store', business_type: 'general', owner_name: 'Omar', owner_email: 'omar@timed.pk', owner_password: 'owner123', city: 'Karachi', province: 'Sindh' });
  const compB = r.json.company_id;
  r = await req('POST', '/api/login', null, { company_id: compB, email: 'omar@timed.pk', password: 'owner123' });
  const tokB = r.json.token;
  r = await req('POST', '/api/super-admin/licenses/generate', sa, { company_id: compB, plan_id: 'starter', duration_days: 90 });
  check('generate 90d key', r.status === 200 && r.json.license?.duration_days === 90 && r.json.license?.is_lifetime !== true, JSON.stringify(r.json));
  const timedKey = r.json.license.license_key;
  r = await req('POST', '/api/license/activate', tokB, { license_key: timedKey });
  check('activate 90d key sets expiry', r.status === 200 && !!r.json.expires_at && r.json.is_lifetime === false, JSON.stringify(r.json));
  r = await req('GET', '/api/license/status', tokB);
  check('timed status: days_remaining > 0', r.json.license?.days_remaining > 0 && r.json.license?.is_lifetime === false, JSON.stringify(r.json.license));

  console.log('== revoke still works on Lifetime ==');
  r = await req('GET', '/api/super-admin/licenses', sa);
  const lifeLic = (r.json.licenses || []).find((l) => l.license_key === lifeKey);
  check('lifetime key listed', !!lifeLic, 'not found');
  r = await req('POST', `/api/super-admin/licenses/${lifeLic.id}/revoke`, sa, { reason: 'test revoke' });
  check('revoke lifetime key', r.status === 200, JSON.stringify(r.json));
  r = await req('GET', `/api/super-admin/companies/${compA}`, sa);
  check('company suspended after revoke', r.json.company?.license_status === 'suspended', JSON.stringify(r.json.company?.license_status));
  r = await req('POST', '/api/login', null, { company_id: compA, email: 'laila@life.pk', password: 'owner123' });
  check('suspended tenant cannot log in', r.status !== 200, 'status=' + r.status);
  r = await req('POST', `/api/super-admin/companies/${compA}/activate`, sa, {});
  check('SA reactivate works', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/login', null, { company_id: compA, email: 'laila@life.pk', password: 'owner123' });
  check('tenant login works after reactivate (still Lifetime)', r.status === 200, JSON.stringify(r.json));
  r = await req('GET', '/api/license/status', tokA);
  check('still Lifetime after reactivate', r.json.license?.is_lifetime === true && r.json.license?.expires_at === null, JSON.stringify(r.json.license));

  console.log('== frontend assets ==');
  const appJs = await (await fetch(BASE + '/app.js')).text();
  check('app.js has Lifetime UI', appJs.includes('Lifetime') && appJs.includes('setLicLifetime') && appJs.includes('is_lifetime'));

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
