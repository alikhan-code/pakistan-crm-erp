// Pakistan CRM & ERP — end-to-end verification (run against a live server)
const BASE = 'http://localhost:8080';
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
  console.log('== 1. Super Admin login admin/admin ==');
  let r = await req('POST', '/api/super-admin/login', null, { username: 'admin', password: 'admin' });
  check('super admin login', r.status === 200 && r.json.token, JSON.stringify(r.json));
  const sa = r.json.token;

  console.log('== 2. Change Super Admin credentials, verify, change back ==');
  r = await req('POST', '/api/super-admin/change-credentials', sa, { current_password: 'admin', new_password: 'Temp@123' });
  check('change password works', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/super-admin/login', null, { username: 'admin', password: 'Temp@123' });
  check('login with new password', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/super-admin/login', null, { username: 'admin', password: 'admin' });
  check('old password rejected', r.status === 401);
  const sa2 = (await req('POST', '/api/super-admin/login', null, { username: 'admin', password: 'Temp@123' })).json.token;
  r = await req('POST', '/api/super-admin/change-credentials', sa2, { current_password: 'Temp@123', new_username: 'admin', new_password: 'admin' });
  check('change back to admin/admin', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/super-admin/change-credentials', sa, { current_password: 'wrong', new_password: 'x' });
  check('wrong current password rejected', r.status === 400);

  console.log('== 3. Register two companies ==');
  r = await req('POST', '/api/register', null, { company_name: 'Al-Shifa Medical Store', business_type: 'pharmacy', owner_name: 'Ahmed Ali', owner_email: 'ahmed@alshifa.pk', owner_password: 'owner123', city: 'Sukkur', province: 'Sindh', phone: '03001234567' });
  check('register pharmacy company', r.status === 200 && r.json.company_id, JSON.stringify(r.json));
  const compA = r.json.company_id;
  r = await req('POST', '/api/register', null, { company_name: 'Karachi Super Mart', business_type: 'supermarket', owner_name: 'Bilal', owner_email: 'bilal@mart.pk', owner_password: 'owner123', city: 'Karachi', province: 'Sindh' });
  check('register supermarket company', r.status === 200 && r.json.company_id, JSON.stringify(r.json));
  const compB = r.json.company_id;

  console.log('== 4. Tenant login + business-type modules ==');
  r = await req('POST', '/api/login', null, { company_id: compA, email: 'ahmed@alshifa.pk', password: 'owner123' });
  check('tenant A login', r.status === 200 && r.json.token, JSON.stringify(r.json));
  const tokA = r.json.token;
  r = await req('POST', '/api/login', null, { company_id: compB, email: 'bilal@mart.pk', password: 'owner123' });
  check('tenant B login', r.status === 200 && r.json.token, JSON.stringify(r.json));
  const tokB = r.json.token;
  r = await req('GET', '/api/me', tokA);
  check('A has pharmacy module, not vehicles', r.json.business_type.id === 'pharmacy' && r.json.company.enabled_modules.includes('pharmacy') && !r.json.company.enabled_modules.includes('vehicles'), JSON.stringify(r.json.company.enabled_modules));
  check('A license shows trial + days remaining', r.json.license.license_status === 'trial' && r.json.license.days_remaining > 0, JSON.stringify(r.json.license));
  r = await req('GET', '/api/me', tokB);
  check('B has loyalty module, not pharmacy', r.json.company.enabled_modules.includes('loyalty') && !r.json.company.enabled_modules.includes('pharmacy'));

  console.log('== 5. Sale round-trip (stock, balance, invoice) ==');
  r = await req('POST', '/api/products', tokA, { name: 'Paracetamol 500mg', sku: 'MED-001', cost: 8, price: 12, stock: 100, batch_no: 'B101', expiry_date: '2027-06-30' });
  check('create product', r.status === 200 && r.json.id, JSON.stringify(r.json));
  const prodId = r.json.id;
  r = await req('POST', '/api/customers', tokA, { name: 'Test Customer', phone: '03009998888', city: 'Sukkur' });
  check('create customer', r.status === 200 && r.json.id, JSON.stringify(r.json));
  const custId = r.json.id;
  r = await req('POST', '/api/sales', tokA, { customer_id: custId, items: [{ product_id: prodId, qty: 2 }], paid: 24, payment_method: 'Cash' });
  check('create sale (2 x 12 = 24)', r.status === 200 && r.json.total === 24 && r.json.invoice_no, JSON.stringify(r.json));
  const saleId = r.json.sale_id;
  r = await req('GET', '/api/products/' + prodId, tokA);
  check('stock decremented 100 -> 98', r.json.row.stock === 98, JSON.stringify(r.json.row));
  const pdfRes = await fetch(BASE + '/api/sales/' + saleId + '/invoice.pdf', { headers: { Authorization: 'Bearer ' + tokA } });
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  check('invoice PDF returns PDF', pdfRes.status === 200 && pdfBuf.slice(0, 5).toString() === '%PDF-', 'status=' + pdfRes.status);
  // PDFKit Flate-compresses content streams and hex-encodes text: inflate, then decode <...> hex strings
  const { inflateSync } = await import('node:zlib');
  let pdfText = '';
  const pdfLatin = pdfBuf.toString('latin1');
  for (const m of pdfLatin.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try { pdfText += inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1'); } catch (e) {}
  }
  const hexDecoded = [...pdfText.matchAll(/<([0-9A-Fa-f]+)>/g)].map(m => { try { return Buffer.from(m[1], 'hex').toString('latin1'); } catch (e) { return ''; } }).join('');
  check('invoice PDF has company name', hexDecoded.includes('Al-Shifa Medical Store'), 'decoded=' + hexDecoded.slice(0, 120));
  r = await req('GET', '/api/reports/sales?range=month', tokA);
  check('sales report shows the sale', r.status === 200 && r.json.report.rows.length === 1 && r.json.report.totals['Total Sales (PKR)'] === 24, JSON.stringify(r.json.report && r.json.report.totals));
  r = await req('GET', '/api/reports/profit_loss?range=month', tokA);
  check('P&L: gross profit 24 - 16 = 8', r.status === 200 && r.json.report.totals['Gross Profit (PKR)'] === 8, JSON.stringify(r.json.report && r.json.report.totals));

  console.log('== 5b. Purchase round-trip (stock increment, supplier balance) ==');
  r = await req('POST', '/api/suppliers', tokA, { name: 'Test Supplier', phone: '03001112222', city: 'Sukkur' });
  check('create supplier', r.status === 200 && r.json.id, JSON.stringify(r.json));
  const supId = r.json.id;
  r = await req('POST', '/api/purchases', tokA, { supplier_id: supId, items: [{ product_id: prodId, qty: 10, cost: 8 }], paid: 0, payment_method: 'Credit (Udhar)' });
  check('create purchase (10 x 8 = 80, unpaid)', r.status === 200 && r.json.total === 80 && r.json.invoice_no, JSON.stringify(r.json));
  r = await req('GET', '/api/products/' + prodId, tokA);
  check('stock incremented 98 -> 108', r.json.row.stock === 108, JSON.stringify(r.json.row));
  r = await req('GET', '/api/suppliers/' + supId, tokA);
  check('supplier balance 80 (credit)', r.json.row.balance === 80, JSON.stringify(r.json.row));
  r = await req('GET', '/api/reports/purchases?range=month', tokA);
  check('purchase report shows the purchase', r.status === 200 && r.json.report.rows.length === 1 && r.json.report.totals['Total (PKR)'] === 80, JSON.stringify(r.json.report && r.json.report.totals));

  console.log('== 6. Tenant isolation ==');
  r = await req('GET', '/api/customers', tokB);
  check('B sees zero customers (A data invisible)', r.status === 200 && r.json.total === 0, JSON.stringify(r.json));
  r = await req('GET', '/api/sales/' + saleId + '/invoice.pdf', tokB);
  check('B cannot open A invoice (404)', r.status === 404, 'status=' + r.status);

  console.log('== 7. License key flow ==');
  r = await req('POST', '/api/super-admin/licenses/generate', sa, { company_id: compA, plan_id: 'professional', duration_days: 90 });
  check('generate key XXXX-XXXX-XXXX-XXXX', r.status === 200 && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(r.json.license.license_key), JSON.stringify(r.json));
  const keyA = r.json.license.license_key;
  r = await req('POST', '/api/license/activate', tokB, { license_key: keyA });
  check('B cannot activate A key (belongs to another company)', r.status === 400, JSON.stringify(r.json));
  r = await req('POST', '/api/license/activate', tokA, { license_key: keyA });
  check('A activates key', r.status === 200 && r.json.plan_id === 'professional', JSON.stringify(r.json));
  r = await req('GET', '/api/license/status', tokA);
  check('license status: professional, ~90 days', r.json.license.plan_id === 'professional' && r.json.license.days_remaining >= 89 && r.json.license.days_remaining <= 90, JSON.stringify(r.json.license));
  r = await req('POST', '/api/license/activate', tokA, { license_key: keyA });
  check('used key cannot be reused', r.status === 400, JSON.stringify(r.json));
  r = await req('POST', '/api/license/activate', tokA, { license_key: 'XXXX-XXXX-XXXX-XXXX' });
  check('fake key rejected', r.status === 400);

  console.log('== 8. Expiry lock + reactivate ==');
  // expire B's trial directly in master DB
  const { execSync } = await import('child_process');
  execSync(`node -e "const {DatabaseSync}=require('node:sqlite'); const d=new DatabaseSync('/home/hatch/workspace/pakistan-crm-erp/data/master.db'); d.prepare(\\"UPDATE companies SET license_expires_at='2020-01-01' WHERE id='${compB}'\\").run();"`);
  r = await req('POST', '/api/login', null, { company_id: compB, email: 'bilal@mart.pk', password: 'owner123' });
  check('expired license blocks login (402 license_expired)', r.status === 402 && r.json.code === 'license_expired', JSON.stringify(r.json));
  r = await req('POST', '/api/super-admin/licenses/generate', sa, { company_id: compB, plan_id: 'starter', duration_days: 30 });
  const keyB = r.json.license.license_key;
  // activation needs a token — B cannot log in, so use a fresh owner token issued before expiry? Instead: Super Admin extends, then B logs in and activates.
  r = await req('POST', '/api/super-admin/companies/' + compB + '/extend', sa, { days: 1 });
  check('super admin extend unblocks (1 day)', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/login', null, { company_id: compB, email: 'bilal@mart.pk', password: 'owner123' });
  check('B can log in after extend', r.status === 200, JSON.stringify(r.json));
  const tokB2 = r.json.token;
  r = await req('POST', '/api/license/activate', tokB2, { license_key: keyB });
  check('B activates its own key after extend', r.status === 200, JSON.stringify(r.json));

  console.log('== 9. Super Admin-only controls (client attempts must fail) ==');
  r = await req('PUT', '/api/settings', tokA, { sales_tax_rate: '17' });
  check('client cannot change tax rate (403)', r.status === 403, JSON.stringify(r.json));
  r = await req('PUT', '/api/settings', tokA, { company_name: 'Hacked Store' });
  check('client cannot rename shop (403)', r.status === 403, JSON.stringify(r.json));
  r = await req('PUT', '/api/settings', tokA, { currency: 'USD' });
  check('client cannot change currency (403)', r.status === 403, JSON.stringify(r.json));
  r = await req('PUT', '/api/role-permissions', tokA, { permissions: {} });
  check('client cannot change role permissions (403)', r.status === 403, JSON.stringify(r.json));
  r = await req('POST', '/api/branches', tokA, { name: 'New Branch' });
  check('client cannot create branch (404/403)', r.status === 404 || r.status === 403, 'status=' + r.status);
  r = await req('PUT', '/api/settings', tokA, { language: 'ur' });
  check('client CAN change own UI language', r.status === 200 && r.json.settings.language === 'ur', JSON.stringify(r.json));

  console.log('== 10. Super Admin changes apply to the company ==');
  r = await req('PUT', '/api/super-admin/companies/' + compA + '/name', sa, { name: 'Al-Shifa Medical Store (New)' });
  check('SA renames company', r.status === 200, JSON.stringify(r.json));
  r = await req('GET', '/api/me', tokA);
  check('client header shows new name', r.json.company.name === 'Al-Shifa Medical Store (New)', JSON.stringify(r.json.company.name));
  r = await req('PUT', '/api/super-admin/companies/' + compA + '/settings', sa, { sales_tax_rate: '17', currency: 'PKR' });
  check('SA sets tax rate 17%', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/sales', tokA, { customer_id: custId, items: [{ product_id: prodId, qty: 1 }], paid: 0, payment_method: 'Credit (Udhar)' });
  check('new sale charges 17% tax (12 + 2.04 = 14.04)', r.status === 200 && Math.abs(r.json.total - 14.04) < 0.01, JSON.stringify(r.json));
  r = await req('PUT', '/api/super-admin/companies/' + compA + '/invoice-settings', sa, { header_text: 'Al-Shifa — Sehat ka saathi', footer_text: 'Shukriya! Dobara tashreef layein.', show_tax_lines: true });
  check('SA sets invoice header/footer', r.status === 200, JSON.stringify(r.json));
  r = await req('GET', '/api/invoice-settings', tokA);
  check('client sees invoice settings read-only', r.status === 200 && r.json.read_only === true && r.json.invoice_settings.footer_text.includes('Shukriya'), JSON.stringify(r.json));
  r = await req('PUT', '/api/super-admin/companies/' + compA + '/report-settings', sa, { enabled_reports: ['daily', 'sales', 'profit_loss'] });
  check('SA restricts reports to 3', r.status === 200, JSON.stringify(r.json));
  r = await req('GET', '/api/reports/audit?range=month', tokA);
  check('disabled report blocked for client (403)', r.status === 403, 'status=' + r.status);
  r = await req('GET', '/api/reports/sales?range=month', tokA);
  check('enabled report still works', r.status === 200);

  console.log('== 11. Super Admin users + suspend ==');
  r = await req('POST', '/api/super-admin/companies/' + compA + '/users', sa, { name: 'Cashier One', email: 'cashier@alshifa.pk', password: 'cash123', role: 'cashier' });
  check('SA creates cashier user', r.status === 200 && r.json.id, JSON.stringify(r.json));
  r = await req('POST', '/api/login', null, { company_id: compA, email: 'cashier@alshifa.pk', password: 'cash123' });
  check('cashier can log in', r.status === 200, JSON.stringify(r.json));
  const tokCash = r.json.token;
  r = await req('POST', '/api/products', tokCash, { name: 'X', price: 1 });
  check('cashier cannot manage products (403)', r.status === 403, 'status=' + r.status);
  r = await req('POST', '/api/super-admin/companies/' + compB + '/suspend', sa, { reason: 'test' });
  check('SA suspends B', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/login', null, { company_id: compB, email: 'bilal@mart.pk', password: 'owner123' });
  check('suspended company cannot log in', r.status === 401, JSON.stringify(r.json));
  r = await req('POST', '/api/super-admin/companies/' + compB + '/activate', sa, {});
  check('SA reactivates B', r.status === 200, JSON.stringify(r.json));
  r = await req('POST', '/api/login', null, { company_id: compB, email: 'bilal@mart.pk', password: 'owner123' });
  check('B logs in again (data intact)', r.status === 200, JSON.stringify(r.json));

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
