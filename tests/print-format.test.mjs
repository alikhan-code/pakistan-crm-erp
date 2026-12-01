// Print formats verification: A4 + Thermal invoice data, Super Admin-only
// default format setting, tenant 403, and frontend print assets.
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

  r = await req('POST', '/api/register', null, { company_name: 'Print Test Store', business_type: 'supermarket', owner_name: 'Tester', owner_email: 't@print.pk', owner_password: 'owner123', city: 'Sukkur', province: 'Sindh', phone: '03001234567' });
  check('register company', r.status === 200 && r.json.company_id, JSON.stringify(r.json));
  const comp = r.json.company_id;

  r = await req('POST', '/api/login', null, { company_id: comp, email: 't@print.pk', password: 'owner123' });
  check('tenant login', r.status === 200 && r.json.token, JSON.stringify(r.json));
  const tok = r.json.token;

  r = await req('POST', '/api/products', tok, { name: 'Test Rice 5kg', sku: 'T-001', cost: 900, price: 1100, stock: 50 });
  const prodId = r.json.id;
  r = await req('POST', '/api/customers', tok, { name: 'Walk-in Test', phone: '03000000000', city: 'Sukkur' });
  const custId = r.json.id;
  r = await req('POST', '/api/sales', tok, { customer_id: custId, items: [{ product_id: prodId, qty: 2 }], paid: 2200, payment_method: 'Cash' });
  check('create sale', r.status === 200 && r.json.invoice_no, JSON.stringify(r.json));
  const saleId = r.json.sale_id;

  console.log('== invoice data endpoint ==');
  r = await req('GET', `/api/sales/${saleId}/invoice`, tok);
  check('invoice JSON 200', r.status === 200, 'status=' + r.status);
  check('has company + items + customer', r.json.company?.name === 'Print Test Store' && r.json.items?.length === 1 && r.json.customer?.name === 'Walk-in Test', JSON.stringify(r.json).slice(0, 300));
  check('default format is a4 initially', r.json.default_print_format === 'a4', JSON.stringify(r.json.default_print_format));
  check('totals present (2200)', Number(r.json.sale?.total) === 2200, JSON.stringify(r.json.sale));

  console.log('== Super Admin sets default to thermal ==');
  r = await req('PUT', `/api/super-admin/companies/${comp}/invoice-settings`, sa, { default_print_format: 'thermal' });
  check('SA set thermal', r.status === 200 && r.json.invoice_settings?.default_print_format === 'thermal', JSON.stringify(r.json));
  r = await req('GET', `/api/sales/${saleId}/invoice`, tok);
  check('invoice now defaults to thermal', r.json.default_print_format === 'thermal', JSON.stringify(r.json.default_print_format));
  r = await req('GET', '/api/invoice-settings', tok);
  check('tenant read-only view shows thermal', r.json.invoice_settings?.default_print_format === 'thermal', JSON.stringify(r.json.invoice_settings));

  console.log('== guards ==');
  r = await req('PUT', `/api/super-admin/companies/${comp}/invoice-settings`, sa, { default_print_format: 'bogus' });
  check('invalid value rejected (keeps thermal)', r.status === 200 && r.json.invoice_settings?.default_print_format === 'thermal', JSON.stringify(r.json));
  r = await req('PUT', `/api/super-admin/companies/${comp}/invoice-settings`, tok, { default_print_format: 'a4' });
  check('tenant cannot change invoice settings (403)', r.status === 403, 'status=' + r.status);
  r = await req('GET', `/api/sales/99999/invoice`, tok);
  check('missing sale 404', r.status === 404, 'status=' + r.status);

  console.log('== frontend print assets ==');
  const appJs = await (await fetch(BASE + '/app.js')).text();
  check('app.js has printInvoice + viewInvoice', appJs.includes('function printInvoice') && appJs.includes('function viewInvoice'));
  check('app.js has Print A4 / Print Thermal buttons', appJs.includes("Print A4") && appJs.includes('Print Thermal'));
  check('app.js has thermal + A4 layouts', appJs.includes('inv-thermal') && appJs.includes('inv-a4'));
  const css = await (await fetch(BASE + '/style.css')).text();
  check('CSS has @media print + 80mm', css.includes('@media print') && css.includes('80mm'));
  const html = await (await fetch(BASE + '/')).text();
  check('index.html has print-page-style @page hook', html.includes('print-page-style'));

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
