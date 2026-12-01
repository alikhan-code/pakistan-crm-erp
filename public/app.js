/* Pakistan CRM & ERP — frontend SPA. Same-origin API, no external resources. */
'use strict';

/* ---------- Module catalogue (labels/icons match server config.js) ---------- */
const MODULES = {
  dashboard:   { label: 'Dashboard',        icon: '📊' },
  customers:   { label: 'Customers',        icon: '👥' },
  products:    { label: 'Products',         icon: '📦' },
  inventory:   { label: 'Inventory',        icon: '🏬' },
  sales:       { label: 'Sales',            icon: '🧾' },
  pos:         { label: 'POS / Billing',    icon: '🛒' },
  purchases:   { label: 'Purchases',        icon: '📥' },
  suppliers:   { label: 'Suppliers',        icon: '🏭' },
  employees:   { label: 'Employees',        icon: '🧑‍💼' },
  accounting:  { label: 'Accounting',       icon: '💰' },
  reports:     { label: 'Reports',          icon: '📈' },
  branches:    { label: 'Branches',         icon: '🏢' },
  users:       { label: 'Users & Roles',    icon: '🔐' },
  settings:    { label: 'Settings',         icon: '⚙️' },
  pharmacy:    { label: 'Pharmacy',         icon: '💊' },
  distributor: { label: 'Distributor',      icon: '🚚' },
  vehicles:    { label: 'Vehicles',         icon: '🚗' },
  workshop:    { label: 'Workshop',         icon: '🔧' },
  patients:    { label: 'Patients',         icon: '🧑‍⚕️' },
  appointments:{ label: 'Appointments',     icon: '📅' },
  laboratory:  { label: 'Laboratory',       icon: '🔬' },
  restaurant:  { label: 'Restaurant',       icon: '🍽️' },
  properties:  { label: 'Properties',       icon: '🏠' },
  courses:     { label: 'Courses',          icon: '🎓' },
  bookings:    { label: 'Bookings',         icon: '✈️' },
  shipments:   { label: 'Shipments',        icon: '📦' },
  projects:    { label: 'Projects',         icon: '🏗️' },
  service_jobs:{ label: 'Service Jobs',     icon: '🛠️' },
  work_orders: { label: 'Work Orders',      icon: '🏭' },
  loyalty:     { label: 'Loyalty',          icon: '⭐' },
};
const SIDEBAR_ORDER = ['dashboard','customers','products','inventory','pos','sales','purchases','suppliers','employees','accounting','reports','branches','users','settings','pharmacy','distributor','vehicles','workshop','patients','appointments','laboratory','restaurant','properties','courses','bookings','shipments','projects','service_jobs','work_orders','loyalty'];

/* Industry module -> generic CRUD entity (null = no data table for this module) */
const INDUSTRY_ENTITY = {
  pharmacy: 'prescriptions', distributor: null, vehicles: 'vehicles', workshop: 'service_records',
  patients: 'patients', appointments: 'appointments', laboratory: 'lab_tests', restaurant: 'restaurant_tables',
  properties: 'properties', courses: 'courses', bookings: 'bookings', shipments: 'shipments',
  projects: 'projects', service_jobs: 'service_jobs', work_orders: 'work_orders', loyalty: null,
};

/* Generic CRUD field definitions: [key, label, type, options?] */
const ENTITY_DEFS = {
  customers: [['name','Name','text',1],['phone','Phone','text'],['email','Email','text'],['address','Address','text'],['city','City','text'],['province','Province','province'],['ntn','NTN','text'],['balance','Balance (PKR)','number'],['loyalty_points','Loyalty Points','number']],
  suppliers: [['name','Name','text',1],['phone','Phone','text'],['email','Email','text'],['address','Address','text'],['city','City','text'],['province','Province','province'],['ntn','NTN','text'],['balance','Balance (PKR)','number']],
  products: [['name','Name','text',1],['sku','SKU','text'],['barcode','Barcode','text'],['category','Category','text'],['cost','Cost (PKR)','number'],['price','Sale Price (PKR)','number'],['stock','Stock','number'],['low_stock','Low-Stock Alert Level','number'],['batch_no','Batch No.','text'],['expiry_date','Expiry Date','date']],
  employees: [['name','Name','text',1],['role','Role / Designation','text'],['phone','Phone','text'],['email','Email','text'],['salary','Salary (PKR)','number'],['joining_date','Joining Date','date'],['branch_id','Branch ID','number'],['active','Active','select',[['1','Yes'],['0','No']]]],
  expenses: [['title','Title','text',1],['category','Category','text'],['amount','Amount (PKR)','number',1],['date','Date','date',1],['branch_id','Branch ID','number'],['note','Note','text']],
  prescriptions: [['patient_name','Patient Name','text',1],['doctor_name','Doctor Name','text'],['medicines','Medicines','textarea'],['date','Date','date',1],['sale_id','Sale ID','number']],
  vehicles: [['make','Make','text'],['model','Model','text'],['year','Year','number'],['chassis_no','Chassis No.','text'],['engine_no','Engine No.','text'],['color','Color','text'],['registration_no','Registration No.','text'],['price','Price (PKR)','number'],['status','Status','select',[['in_stock','In Stock'],['sold','Sold'],['reserved','Reserved']]],['customer_id','Customer ID','number']],
  service_records: [['vehicle_id','Vehicle ID','number'],['customer_id','Customer ID','number'],['service_type','Service Type','text'],['description','Description','textarea'],['cost','Cost (PKR)','number'],['date','Date','date',1],['status','Status','select',[['pending','Pending'],['in_progress','In Progress'],['completed','Completed']]]],
  patients: [['name','Name','text',1],['age','Age','number'],['gender','Gender','select',[['Male','Male'],['Female','Female'],['Other','Other']]],['blood_group','Blood Group','text'],['phone','Phone','text'],['address','Address','text'],['history','Medical History','textarea']],
  appointments: [['patient_id','Patient ID','number'],['doctor_name','Doctor Name','text',1],['date','Date','date',1],['time','Time','text'],['reason','Reason','text'],['status','Status','select',[['scheduled','Scheduled'],['completed','Completed'],['cancelled','Cancelled']]]],
  lab_tests: [['patient_id','Patient ID','number'],['test_name','Test Name','text',1],['result','Result','text'],['date','Date','date',1],['status','Status','select',[['pending','Pending'],['completed','Completed']]]],
  properties: [['title','Title','text',1],['type','Type','text'],['location','Location','text'],['area','Area','text'],['price','Price (PKR)','number'],['status','Status','select',[['available','Available'],['sold','Sold'],['rented','Rented']]],['owner_name','Owner Name','text']],
  courses: [['name','Course Name','text',1],['duration','Duration','text'],['fee','Fee (PKR)','number'],['teacher','Teacher','text'],['students','Students','number']],
  bookings: [['customer_name','Customer Name','text',1],['service','Service','text'],['destination','Destination','text'],['travel_date','Travel Date','date'],['amount','Amount (PKR)','number'],['status','Status','select',[['confirmed','Confirmed'],['pending','Pending'],['cancelled','Cancelled']]]],
  shipments: [['tracking_no','Tracking No.','text'],['sender','Sender','text'],['receiver','Receiver','text'],['origin','Origin','text'],['destination','Destination','text'],['weight','Weight (kg)','number'],['amount','Amount (PKR)','number'],['status','Status','select',[['booked','Booked'],['in_transit','In Transit'],['delivered','Delivered']]]],
  projects: [['name','Project Name','text',1],['client','Client','text'],['location','Location','text'],['budget','Budget (PKR)','number'],['spent','Spent (PKR)','number'],['status','Status','select',[['ongoing','Ongoing'],['completed','Completed'],['on_hold','On Hold']]],['start_date','Start Date','date'],['end_date','End Date','date']],
  service_jobs: [['customer_name','Customer Name','text',1],['service_type','Service Type','text'],['description','Description','textarea'],['amount','Amount (PKR)','number'],['status','Status','select',[['open','Open'],['in_progress','In Progress'],['done','Done']]],['date','Date','date',1]],
  work_orders: [['product_name','Product Name','text',1],['qty','Quantity','number'],['status','Status','select',[['pending','Pending'],['in_progress','In Progress'],['completed','Completed']]],['start_date','Start Date','date'],['end_date','End Date','date']],
  restaurant_tables: [['name','Table Name','text',1],['seats','Seats','number'],['status','Status','select',[['free','Free'],['occupied','Occupied'],['reserved','Reserved']]]],
  payments: [['type','Type','select',[['sale','Sale Receipt'],['purchase','Purchase Payment'],['other','Other']]],['party_type','Party','select',[['customer','Customer'],['supplier','Supplier']]],['party_id','Party ID','number'],['amount','Amount (PKR)','number',1],['method','Method','method'],['direction','Direction','select',[['in','Money In (Receive)'],['out','Money Out (Pay)']]],['ref','Reference','text'],['date','Date','date',1]],
};

const REPORTS = [
  ['daily','Daily Summary'],['sales','Sales Report'],['purchases','Purchase Report'],
  ['profit_loss','Profit & Loss'],['cash_flow','Cash Flow'],['income_expense','Income & Expense'],
  ['customer_ledger','Customer Ledger'],['supplier_ledger','Supplier Ledger'],['outstanding','Outstanding / Udhar'],
  ['tax','Tax Report'],['inventory','Inventory Report'],['employee_performance','Employee Performance'],['audit','Audit Log'],
];
const RANGES = [['today','Today'],['yesterday','Yesterday'],['week','This Week'],['month','This Month'],['prev_month','Previous Month'],['year','This Year'],['custom','Custom Range']];
const ALL_MODULE_IDS = Object.keys(MODULES);
const ALL_REPORT_IDS = REPORTS.map(r => r[0]);

/* ---------- i18n (nav labels + common buttons) ---------- */
const I18N = {
  en: { dashboard:'Dashboard',customers:'Customers',products:'Products',inventory:'Inventory',sales:'Sales',pos:'POS / Billing',purchases:'Purchases',suppliers:'Suppliers',employees:'Employees',accounting:'Accounting',reports:'Reports',branches:'Branches',users:'Users & Roles',settings:'Settings',logout:'Logout',save:'Save',cancel:'Cancel',add:'Add',edit:'Edit',delete:'Delete',search:'Search',actions:'Actions',back:'Back',download:'Download',export:'Export',submit:'Submit',close:'Close',refresh:'Refresh',companies:'Companies',plans:'Plans',licenses:'Licenses',audit:'Audit Log',pharmacy:'Pharmacy',distributor:'Distributor',vehicles:'Vehicles',workshop:'Workshop',patients:'Patients',appointments:'Appointments',laboratory:'Laboratory',restaurant:'Restaurant',properties:'Properties',courses:'Courses',bookings:'Bookings',shipments:'Shipments',projects:'Projects',service_jobs:'Service Jobs',work_orders:'Work Orders',loyalty:'Loyalty' },
  ur: { dashboard:'ڈیش بورڈ',customers:'گاہک',products:'مصنوعات',inventory:'اسٹاک',sales:'فروخت',pos:'پی او ایس / بلنگ',purchases:'خریداری',suppliers:'سپلائرز',employees:'ملازمین',accounting:'اکاؤنٹنگ',reports:'رپورٹس',branches:'برانچیں',users:'صارفین اور کردار',settings:'ترتیبات',logout:'لاگ آؤٹ',save:'محفوظ کریں',cancel:'منسوخ کریں',add:'شامل کریں',edit:'ترمیم',delete:'حذف کریں',search:'تلاش کریں',actions:'کارروائی',back:'واپس',download:'ڈاؤن لوڈ',export:'ایکسپورٹ',submit:'جمع کرائیں',close:'بند کریں',refresh:'تازہ کریں',companies:'کمپنیاں',plans:'پلانز',licenses:'لائسنس',audit:'آڈٹ لاگ',pharmacy:'فارمیسی',distributor:'ڈسٹری بیوٹر',vehicles:'گاڑیاں',workshop:'ورکشاپ',patients:'مریض',appointments:'اپائنٹمنٹس',laboratory:'لیبارٹری',restaurant:'ریسٹورنٹ',properties:'پراپرٹیز',courses:'کورسز',bookings:'بکنگز',shipments:'شپمنٹس',projects:'پراجیکٹس',service_jobs:'سروس جابز',work_orders:'ورک آرڈرز',loyalty:'لائلٹی' },
};
function t(key){ const d = I18N[state.lang] || I18N.en; return d[key] || (I18N.en[key] || key); }

/* ---------- State ---------- */
const state = {
  token: localStorage.getItem('pkcrm_token') || null,
  role: localStorage.getItem('pkcrm_role') || null,      // 'company' | 'super'
  lang: localStorage.getItem('pkcrm_lang') || 'en',
  me: null,            // /api/me
  meta: null,          // /api/meta
  businessTypes: null,
  plans: null,
  view: 'login',       // current client page id or super page id
  loginTab: 'company',
  licenseCtx: null,    // {companyId, companyName, reason}
  pendingCompany: null,// company id from a failed license login (for retry)
  report: { name: 'sales', range: 'month', from: '', to: '', branch_id: '', user_id: '', customer_id: '', supplier_id: '', data: null },
  pos: { rows: [], customer_id: '', branch_id: 1, discount: 0, paid: 0, method: 'Cash', lastSale: null },
  purchase: { rows: [], supplier_id: '', branch_id: 1, discount: 0, paid: 0, method: 'Cash', last: null },
  saCompany: null,     // super-admin selected company detail
  saCompanyTab: 'overview',
  crud: {},            // per-entity list cache {entity:{rows,total,q}}
};

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => 'PKR ' + (Number(n || 0)).toLocaleString('en-PK', { maximumFractionDigits: 2 });
const fmtN = n => (Number(n || 0)).toLocaleString('en-PK', { maximumFractionDigits: 2 });
const todayISO = () => new Date().toISOString().slice(0, 10);
const dt = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleDateString('en-GB') + (String(s).length > 10 ? ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''); };
const money = v => (typeof v === 'number' && Math.abs(v) > 0 && (String(v).includes('.') || v > 1000)) ? fmt(v) : esc(v);
function toast(msg, kind){ const el = document.createElement('div'); el.className = 'toast' + (kind ? ' ' + kind : ''); el.textContent = msg; $('#toast-root').appendChild(el); setTimeout(() => el.remove(), 4200); }
function openModal(html){ $('#modal-root').innerHTML = `<div class="modal-back" onclick="if(event.target===this)closeModal()"><div class="modal">${html}</div></div>`; }
function closeModal(){ $('#modal-root').innerHTML = ''; }
function fieldHtml(def, val, prefix){
  const [key, label, type, req, opts] = def;
  const v = val == null ? '' : val;
  const reqAttr = req ? ' required' : '';
  let input;
  if (type === 'select') input = `<select name="${key}"${reqAttr}>${opts.map(o => `<option value="${esc(o[0])}"${String(v) === String(o[0]) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  else if (type === 'province') input = `<select name="${key}"${reqAttr}><option value="">—</option>${(state.meta?.provinces || []).map(p => `<option${p === v ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>`;
  else if (type === 'method') input = `<select name="${key}"${reqAttr}>${(state.meta?.payment_methods || ['Cash']).map(m => `<option${m === v ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>`;
  else if (type === 'textarea') input = `<textarea name="${key}" rows="3">${esc(v)}</textarea>`;
  else if (type === 'date') input = `<input type="date" name="${key}" value="${esc(String(v).slice(0, 10))}"${reqAttr}>`;
  else if (type === 'number') input = `<input type="number" step="any" name="${key}" value="${esc(v)}"${reqAttr}>`;
  else input = `<input type="text" name="${key}" value="${esc(v)}"${reqAttr}>`;
  return `<div class="form-row"><label>${esc(label)}${req ? ' *' : ''}</label>${input}</div>`;
}
function formDataToObj(form){
  const o = {};
  new FormData(form).forEach((v, k) => { o[k] = v; });
  return o;
}

/* ---------- API layer ---------- */
async function api(path, opts = {}){
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}), ...(opts.headers || {}) },
  });
  let data = null;
  const txt = await res.text();
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = { error: txt }; }
  if (res.status === 402 && data && data.code === 'license_expired') {
    showLicenseExpired(state.me?.company?.name || state.pendingCompany || '');
    throw { status: 402, code: 'license_expired', error: data.error || 'License expired' };
  }
  if (res.status === 401) { logout(true); throw { status: 401, error: data?.error || 'Session expired' }; }
  if (!res.ok) throw { status: res.status, error: (data && data.error) || ('Request failed (' + res.status + ')') };
  return data;
}
async function apiDownload(path, filename){
  const res = await fetch(path, { headers: state.token ? { Authorization: 'Bearer ' + state.token } : {} });
  if (res.status === 402) { const d = await res.json().catch(() => ({})); showLicenseExpired(''); throw { status: 402, error: d.error || 'License expired' }; }
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw { status: res.status, error: d.error || 'Download failed' }; }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function logout(silent){
  state.token = null; state.role = null; state.me = null; state.saCompany = null;
  localStorage.removeItem('pkcrm_token'); localStorage.removeItem('pkcrm_role');
  if (!silent) toast('Logged out');
  renderLogin();
}
async function loadPublic(){
  if (!state.meta) state.meta = await fetch('/api/meta').then(r => r.json()).catch(() => null);
  if (!state.businessTypes) state.businessTypes = await fetch('/api/business-types').then(r => r.json()).catch(() => []);
  if (!state.plans) state.plans = await fetch('/api/plans').then(r => r.json()).catch(() => []);
}

/* ---------- Auth screens ---------- */
function langToggleHTML(){
  return `<div class="lang-toggle"><button class="${state.lang === 'en' ? 'active' : ''}" onclick="setLang('en')">English</button><button class="${state.lang === 'ur' ? 'active' : ''}" onclick="setLang('ur')">اردو</button></div>`;
}
async function setLang(lang){
  state.lang = lang; localStorage.setItem('pkcrm_lang', lang);
  if (state.role === 'company' && state.token) {
    try { await api('/api/settings', { method: 'PUT', body: JSON.stringify({ language: lang }) }); } catch (e) { /* language saved locally even if server rejects */ }
  }
  rerender();
}
function rerender(){
  if (!state.token) renderLogin();
  else if (state.role === 'super') renderSuperShell();
  else renderClientShell();
}
function brandHTML(){
  return `<div class="brand"><div class="logo">🏢</div><h1>Pakistan CRM &amp; ERP</h1><p>All-in-One Business Management — Pakistan</p></div>`;
}
async function renderLogin(){
  await loadPublic();
  const tab = state.loginTab;
  $('#app').innerHTML = `<div class="auth-wrap"><div class="auth-card">
    ${brandHTML()}
    <div class="tabs">
      <button class="${tab === 'company' ? 'active' : ''}" onclick="state.loginTab='company';renderLogin()">Company Login</button>
      <button class="${tab === 'super' ? 'active' : ''}" onclick="state.loginTab='super';renderLogin()">Super Admin Login</button>
    </div>
    <div id="login-err"></div>
    ${tab === 'company' ? `
    <form onsubmit="doCompanyLogin(event)">
      <div class="form-row"><label>Company ID *</label><input name="company_id" placeholder="e.g. PKC-0001" required autocomplete="off"></div>
      <div class="form-row"><label>Email *</label><input type="email" name="email" placeholder="owner@email.com" required></div>
      <div class="form-row"><label>Password *</label><input type="password" name="password" required></div>
      <button class="btn navy block" type="submit">Login to Company</button>
    </form>
    <p class="muted small" style="text-align:center;margin-top:16px">New business? <a href="#" onclick="renderRegister();return false">Register Company</a> — 14-day free trial, no card needed.</p>`
    : `
    <form onsubmit="doSuperLogin(event)">
      <div class="form-row"><label>Username *</label><input name="username" placeholder="admin" required autocomplete="off"></div>
      <div class="form-row"><label>Password *</label><input type="password" name="password" required></div>
      <button class="btn navy block" type="submit">Login as Super Admin</button>
    </form>
    <p class="muted small" style="text-align:center;margin-top:16px">Default: <b>admin / admin</b> — change it in Super Admin → Settings.</p>`}
    <div class="flex" style="justify-content:center;margin-top:18px">${langToggleHTML()}</div>
  </div></div>`;
}
function loginError(msg){ const el = $('#login-err'); if (el) el.innerHTML = `<div class="error">${esc(msg)}</div>`; }
async function doCompanyLogin(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  try {
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 402 && data.code === 'license_expired') {
      state.pendingCompany = b.company_id;
      showLicenseExpired(b.company_id);
      return;
    }
    if (!res.ok) return loginError(data.error || 'Login failed');
    state.token = data.token; state.role = 'company';
    localStorage.setItem('pkcrm_token', data.token); localStorage.setItem('pkcrm_role', 'company');
    await enterCompany();
  } catch (e) { loginError('Cannot reach server. Is the backend running?'); }
}
async function doSuperLogin(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  try {
    const data = await api('/api/super-admin/login', { method: 'POST', body: JSON.stringify(b) });
    state.token = data.token; state.role = 'super';
    localStorage.setItem('pkcrm_token', data.token); localStorage.setItem('pkcrm_role', 'super');
    state.view = 'sa-dashboard';
    renderSuperShell();
    toast('Welcome, Super Admin');
  } catch (e) { loginError(e.error || 'Login failed'); }
}
async function enterCompany(){
  try {
    state.me = await api('/api/me');
    if (state.me.settings?.language && state.me.settings.language !== state.lang) {
      state.lang = state.me.settings.language; localStorage.setItem('pkcrm_lang', state.lang);
    }
    state.view = 'dashboard';
    renderClientShell();
    toast('Welcome, ' + (state.me.user?.name || ''));
  } catch (e) {
    if (e.code === 'license_expired') return; // license screen already shown
    loginError(e.error || 'Could not load company');
  }
}

/* ---------- Registration ---------- */
let regType = '';
async function renderRegister(){
  await loadPublic();
  const types = state.businessTypes || [];
  $('#app').innerHTML = `<div class="auth-wrap"><div class="auth-card wide">
    ${brandHTML()}
    <h2 style="text-align:center">Register Your Company</h2>
    <p class="muted" style="text-align:center">14-day free trial on every plan. Pick your business type below.</p>
    <div id="reg-err"></div>
    <form onsubmit="doRegister(event)">
      <div class="two-col">
        <div class="form-row"><label>Company / Shop Name *</label><input name="company_name" required></div>
        <div class="form-row"><label>Owner Name *</label><input name="owner_name" required></div>
        <div class="form-row"><label>Owner Email *</label><input type="email" name="owner_email" required></div>
        <div class="form-row"><label>Password * (min 4 characters)</label><input type="password" name="owner_password" minlength="4" required></div>
        <div class="form-row"><label>Phone</label><input name="phone"></div>
        <div class="form-row"><label>City</label><input name="city"></div>
        <div class="form-row"><label>Province</label><select name="province"><option value="">—</option>${(state.meta?.provinces || []).map(p => `<option>${esc(p)}</option>`).join('')}</select></div>
        <div class="form-row"><label>Address</label><input name="address"></div>
        <div class="form-row"><label>NTN (optional)</label><input name="ntn"></div>
        <div class="form-row"><label>STRN (optional)</label><input name="strn"></div>
      </div>
      <h3>Business Type * — select one</h3>
      <div class="type-grid" id="type-grid">
        ${types.map(tp => `<div class="type-card" data-id="${esc(tp.id)}" onclick="pickType('${esc(tp.id)}')"><div class="ic">${esc(tp.icon)}</div><div class="nm">${esc(tp.name)}</div></div>`).join('')}
      </div>
      <div class="flex mt" style="justify-content:space-between">
        <a href="#" onclick="renderLogin();return false">← Back to Login</a>
        <button class="btn navy" type="submit">Create Company &amp; Start 14-Day Trial</button>
      </div>
    </form>
  </div></div>`;
  regType = '';
}
function pickType(id){
  regType = id;
  document.querySelectorAll('#type-grid .type-card').forEach(c => c.classList.toggle('sel', c.dataset.id === id));
}
async function doRegister(ev){
  ev.preventDefault();
  if (!regType) { $('#reg-err').innerHTML = '<div class="error">Please select a business type.</div>'; return; }
  const b = formDataToObj(ev.target); b.business_type = regType;
  try {
    const data = await api('/api/register', { method: 'POST', body: JSON.stringify(b) });
    const trial = data.trial_expires_at ? new Date(data.trial_expires_at).toLocaleDateString('en-GB') : '';
    $('#app').innerHTML = `<div class="auth-wrap"><div class="auth-card">
      ${brandHTML()}
      <div class="success" style="text-align:center"><b>🎉 Company registered successfully!</b><br>Your 14-day free trial is active${trial ? ' until <b>' + esc(trial) + '</b>' : ''}.</div>
      <p style="text-align:center">Your Company ID — <b>save it, you need it to log in:</b></p>
      <div class="big-key">${esc(data.company_id)}</div>
      <p class="muted small" style="text-align:center">Business type: <b>${esc((state.businessTypes || []).find(x => x.id === data.business_type)?.name || data.business_type)}</b><br>Log in with this Company ID + your owner email and password.</p>
      <button class="btn navy block" onclick="state.loginTab='company';renderLogin()">Go to Company Login →</button>
    </div></div>`;
  } catch (e) { $('#reg-err').innerHTML = `<div class="error">${esc(e.error || 'Registration failed')}</div>`; window.scrollTo(0, 0); }
}

/* ---------- License expired ---------- */
function showLicenseExpired(companyLabel){
  state.licenseCtx = { company: companyLabel || '' };
  const hasToken = !!state.token;
  $('#app').innerHTML = `<div class="auth-wrap"><div class="auth-card">
    <div class="brand"><div class="logo">🔒</div><h1>License Expired</h1><p>Your subscription has ended${companyLabel ? ' — ' + esc(companyLabel) : ''}.</p></div>
    <div class="note"><b>Your data is safe.</b> Nothing is deleted when a license expires — sales, customers, stock and all records are kept. Activate a new license key to continue using the app.</div>
    <div id="lic-err"></div>
    ${hasToken ? `
    <form onsubmit="doActivateLicense(event)">
      <div class="form-row"><label>Paste your new license key *</label><input name="license_key" placeholder="XXXX-XXXX-XXXX-XXXX" required style="text-transform:uppercase" autocomplete="off"></div>
      <button class="btn block" type="submit">Activate License &amp; Continue</button>
    </form>` : `
    <div class="error">You are not signed in with an active session, so a key cannot be activated from here. Please contact your Super Admin: they can either <b>extend your license</b> or generate a new key — then log in again. If you signed in earlier today, <a href="#" onclick="renderLogin();return false">go back to login</a> and your saved session may still activate the key.</div>
    <form onsubmit="doActivateLicense(event)">
      <div class="form-row"><label>Paste your new license key (works if you have a saved session)</label><input name="license_key" placeholder="XXXX-XXXX-XXXX-XXXX" style="text-transform:uppercase" autocomplete="off"></div>
      <button class="btn block" type="submit">Try to Activate License</button>
    </form>`}
    <p class="muted small" style="text-align:center;margin-top:14px">Need a key? Contact your Super Admin — only Super Admin can generate license keys.<br><a href="#" onclick="logout();return false">Back to Login</a></p>
  </div></div>`;
}
async function doActivateLicense(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  try {
    const data = await api('/api/license/activate', { method: 'POST', body: JSON.stringify({ license_key: b.license_key }) });
    toast('License activated — ' + (data.plan_id || '') + (data.is_lifetime ? ' (Lifetime — never expires)' : ' until ' + (data.expires_at ? new Date(data.expires_at).toLocaleDateString('en-GB') : '')), 'ok');
    if (state.role === 'company') await enterCompany();
    else renderLogin();
  } catch (e) {
    const el = $('#lic-err'); if (el) el.innerHTML = `<div class="error">${esc(e.error || 'Activation failed')}</div>`;
  }
}

/* ---------- Client shell ---------- */
function enabledModules(){
  const mods = state.me?.company?.enabled_modules || [];
  return SIDEBAR_ORDER.filter(m => mods.includes(m));
}
function moduleLabel(id){ return t(id) !== id ? t(id) : (MODULES[id]?.label || id); }
function renderClientShell(){
  const me = state.me, c = me.company;
  const mods = enabledModules();
  const cur = mods.includes(state.view) ? state.view : (mods[0] || 'dashboard');
  state.view = cur;
  $('#app').innerHTML = `<div class="shell">
    <aside class="sidebar">
      <div class="side-brand"><div class="t">${esc(c.name || 'Company')}</div><div class="s">${esc(me.business_type?.name || '')} · ${esc(c.id)}</div></div>
      <div class="side-user"><b>${esc(me.user?.name || '')}</b>${esc(me.user?.role || '')} · ${esc(me.user?.email || '')}</div>
      <nav class="side-nav">
        ${mods.map(m => `<button class="${cur === m ? 'active' : ''}" onclick="goClient('${m}')"><span class="ic">${MODULES[m]?.icon || '•'}</span><span class="lb">${esc(moduleLabel(m))}</span></button>`).join('')}
      </nav>
      <div class="side-foot"><div class="flex spread" style="margin-bottom:8px">${langToggleHTML()}</div><button class="btn ghost block" onclick="logout()"><span>🚪</span><span>${esc(t('logout'))}</span></button></div>
    </aside>
    <main class="main" id="page"></main>
  </div>`;
  renderClientPage(cur);
}
function goClient(view){ state.view = view; renderClientShell(); }
async function renderClientPage(view){
  const el = $('#page'); if (!el) return;
  el.innerHTML = '<p class="muted">Loading…</p>';
  try {
    if (view === 'dashboard') await pageDashboard(el);
    else if (view === 'pos') await pagePOS(el);
    else if (view === 'sales') await pageSalesList(el);
    else if (view === 'purchases') await pagePurchases(el);
    else if (view === 'accounting') await pageAccounting(el);
    else if (view === 'reports') await pageReports(el);
    else if (view === 'settings') await pageSettings(el);
    else if (view === 'branches') await pageBranches(el);
    else if (view === 'users') await pageUsersReadOnly(el);
    else if (view === 'inventory') await pageInventory(el);
    else if (INDUSTRY_ENTITY[view] !== undefined) await pageIndustry(el, view);
    else if (ENTITY_DEFS[view]) await pageEntity(el, view, moduleLabel(view));
    else el.innerHTML = `<div class="error">Module "${esc(view)}" is not available.</div>`;
  } catch (e) {
    if (e.code === 'license_expired') return;
    el.innerHTML = `<div class="error">${esc(e.error || 'Failed to load page')}</div>`;
  }
}
function pageHead(title, sub){
  return `<div class="topbar"><h1>${esc(title)}</h1><div class="muted small">${esc(sub || '')}</div></div>`;
}
function licenseBadge(lic){
  if (!lic) return '';
  if (lic.is_lifetime) return `<span class="badge green">♾️ Lifetime</span>`;
  const days = lic.days_remaining;
  const cls = lic.expired || (days !== null && days < 0) ? 'red' : (days !== null && days <= 7) ? 'amber' : 'green';
  const txt = lic.expired ? 'Expired' : (days === null ? (lic.license_status || '') : days + ' days left');
  return `<span class="badge ${cls}">${esc(txt)}</span>`;
}

/* ---------- Dashboard ---------- */
async function pageDashboard(el){
  const d = await api('/api/dashboard');
  const lic = state.me.license;
  const chart = d.sales_chart || [];
  const max = Math.max(1, ...chart.map(c => Number(c.total || 0)));
  const W = 640, H = 180, pad = 26, bw = chart.length ? (W - pad * 2) / chart.length : 0;
  const bars = chart.map((c, i) => {
    const h = Math.max(2, (Number(c.total || 0) / max) * (H - pad - 20));
    const x = pad + i * bw + 3, y = H - pad - h;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="#0891b2"><title>${esc(c.d)} — ${fmt(c.total)}</title></rect><text x="${(x + bw / 2 - 3).toFixed(1)}" y="${(H - 8).toFixed(1)}" font-size="9" fill="#64748b">${esc(String(c.d).slice(5))}</text>`;
  }).join('');
  const [lowStock, expiring] = await Promise.all([
    api('/api/products?limit=500').then(r => (r.rows || []).filter(p => Number(p.stock) <= Number(p.low_stock ?? 5))).catch(() => []),
    api('/api/products?limit=500').then(r => { const now = new Date(), later = new Date(Date.now() + 30 * 864e5); return (r.rows || []).filter(p => p.expiry_date && new Date(p.expiry_date) >= now && new Date(p.expiry_date) <= later); }).catch(() => []),
  ]);
  el.innerHTML = `${pageHead('Dashboard', state.me.company.name)}
  <div class="cards">
    <div class="stat"><div class="lbl">Today's Sales</div><div class="val">${fmt(d.today.total)}</div><div class="sub">${d.today.invoices} invoices · Collected ${fmt(d.today.collected)}</div></div>
    <div class="stat"><div class="lbl">This Month</div><div class="val">${fmt(d.month.total)}</div><div class="sub">${d.month.invoices} invoices</div></div>
    <div class="stat"><div class="lbl">Receivable (Udhar)</div><div class="val">${fmt(d.outstanding)}</div><div class="sub">Owed by customers</div></div>
    <div class="stat"><div class="lbl">Payable</div><div class="val">${fmt(d.payable)}</div><div class="sub">Owed to suppliers</div></div>
    <div class="stat"><div class="lbl">Stock Value</div><div class="val">${fmt(d.stock_value)}</div><div class="sub">${d.low_stock} low-stock items</div></div>
    <div class="stat"><div class="lbl">Expiring Soon</div><div class="val">${d.expiring_soon}</div><div class="sub">Products expiring in 30 days</div></div>
  </div>
  <div class="grid2">
    <div class="panel"><h2>📈 Sales — Last 14 Days</h2>
      ${chart.length ? `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Sales chart">${bars}<line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#dbe3ea"/></svg>` : '<p class="muted">No sales in the last 14 days yet.</p>'}
      <h3 class="mt">Top Products</h3>
      ${(d.top_products || []).length ? `<table class="tbl"><tr><th>Product</th><th class="num">Qty</th><th class="num">Total</th></tr>${d.top_products.map(p => `<tr><td>${esc(p.product_name)}</td><td class="num">${fmtN(p.qty)}</td><td class="num">${fmt(p.total)}</td></tr>`).join('')}</table>` : '<p class="muted">No product sales yet.</p>'}
    </div>
    <div>
      <div class="panel"><h2>🔑 License</h2>
        <dl class="kv">
          <dt>Plan</dt><dd><b>${esc(lic?.plan_name || '—')}</b> ${licenseBadge(lic)}</dd>
          <dt>Status</dt><dd>${esc(lic?.license_status || '—')}</dd>
          <dt>Expires</dt><dd>${lic?.is_lifetime ? '♾️ Lifetime — never expires' : (lic?.expires_at ? esc(new Date(lic.expires_at).toLocaleDateString('en-GB')) : '—')}</dd>
          <dt>Days Remaining</dt><dd>${lic?.is_lifetime ? '♾️ Lifetime' : (lic?.days_remaining == null ? '—' : esc(String(lic.days_remaining)))}</dd>
          <dt>License Key</dt><dd class="mono">${esc(lic?.license_key || '—')}</dd>
        </dl>
        <div class="progress mt"><i style="width:${lic?.is_lifetime ? 100 : (lic?.days_remaining == null ? 0 : Math.max(0, Math.min(100, (lic.days_remaining / 30) * 100)))}%"></i></div>
        <p class="muted small mt">To renew, contact your Super Admin for a new license key, then paste it on the License screen (or use the button below if your session is still active).</p>
        <button class="btn ghost sm" onclick="showLicenseExpired('${esc(state.me.company.id)}')">Enter New License Key</button>
      </div>
      <div class="panel"><h2>⚠️ Alerts</h2>
        <ul class="alert-list">
          ${lowStock.length ? lowStock.slice(0, 6).map(p => `<li class="warn">⚠️ Low stock: <b>${esc(p.name)}</b> — ${fmtN(p.stock)} left (alert at ${fmtN(p.low_stock)})</li>`).join('') : '<li class="info">✅ No low-stock items.</li>'}
          ${expiring.length ? expiring.slice(0, 6).map(p => `<li class="warn">📅 Expiring: <b>${esc(p.name)}</b> — ${esc(p.expiry_date)}${p.batch_no ? ' (Batch ' + esc(p.batch_no) + ')' : ''}</li>`).join('') : '<li class="info">✅ Nothing expiring in the next 30 days.</li>'}
        </ul>
      </div>
    </div>
  </div>
  <div class="panel"><h2>🧾 Recent Sales</h2>
    ${(d.recent_sales || []).length ? `<div class="tbl-wrap"><table class="tbl"><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Method</th><th>Status</th><th class="num">Total</th><th class="num">Paid</th><th></th></tr>
    ${d.recent_sales.map(s => `<tr><td class="mono">${esc(s.invoice_no)}</td><td>${esc(String(s.date || '').slice(0, 10))}</td><td>${esc(s.customer_name)}</td><td>${esc(s.payment_method || '')}</td><td><span class="badge ${s.status === 'paid' ? 'green' : s.status === 'part_paid' ? 'amber' : 'red'}">${esc(s.status)}</span></td><td class="num">${fmt(s.total)}</td><td class="num">${fmt(s.paid)}</td><td><button class="btn ghost sm" onclick="viewInvoice(${s.id})">View / Print</button> <button class="btn ghost sm" onclick="downloadInvoice(${s.id},'${esc(s.invoice_no)}')">PDF</button></td></tr>`).join('')}</table></div>` : '<p class="muted">No sales yet — create your first sale from POS / Billing.</p>'}
  </div>`;
}
async function downloadInvoice(saleId, invoiceNo){
  try { await apiDownload(`/api/sales/${saleId}/invoice.pdf`, (invoiceNo || 'invoice') + '.pdf'); toast('Invoice PDF downloaded', 'ok'); }
  catch (e) { toast(e.error || 'Could not download invoice', 'err'); }
}

/* ---------- Invoice view + print: A4 and Thermal (80mm) ---------- */
// Both print layouts are rendered from the same live invoice data.
// The company's default print format is set by Super Admin (invoice settings);
// the cashier picks A4 or Thermal per print with the buttons below.
// Printing uses the browser print CSS: @page is set to A4 or 80mm at print time.
async function viewInvoice(saleId){
  let d;
  try { d = await api(`/api/sales/${saleId}/invoice`); }
  catch (e) { toast(e.error || 'Could not load invoice', 'err'); return; }
  const c = d.company || {}, inv = d.invoice_settings || {}, s = d.sale || {};
  const items = d.items || [];
  const cust = d.customer;
  const defFmt = d.default_print_format === 'thermal' ? 'thermal' : 'a4';
  const money2 = v => 'PKR ' + (Number(v || 0)).toFixed(2);
  const addr = [c.address, c.city, c.province].filter(Boolean).join(', ');
  const itemRowsA4 = items.map(it => `<tr><td>${esc(it.product_name)}</td><td class="num">${esc(it.qty)}</td><td class="num">${money2(it.price)}</td><td class="num">${money2(it.discount)}</td><td class="num">${money2(it.total)}</td></tr>`).join('');
  const itemRowsTh = items.map(it => `<div class="th-line"><span>${esc(it.product_name)}</span><span>${esc(it.qty)} × ${money2(it.price)}</span></div><div class="th-line th-total"><span></span><span>${money2(it.total)}</span></div>`).join('');
  const taxRowA4 = inv.show_tax_lines !== false ? `<tr><td>Sales Tax</td><td class="num">${money2(s.tax)}</td></tr>` : '';
  const taxRowTh = inv.show_tax_lines !== false ? `<div class="th-line"><span>Sales Tax</span><span>${money2(s.tax)}</span></div>` : '';
  const ntnLine = inv.show_ntn !== false && (c.ntn || c.strn) ? `<div>NTN: ${esc(c.ntn || '-')} &nbsp; STRN: ${esc(c.strn || '-')}</div>` : '';
  openModal(`<div id="invoice-modal" data-preview="${defFmt}">
    <div class="no-print">
      <h2 style="margin-top:0">🧾 Invoice ${esc(s.invoice_no || '')}</h2>
      <p class="muted small">Default print format: <b>${defFmt === 'thermal' ? 'Thermal (80mm)' : 'A4'}</b> — set by Super Admin. Pick a format to print:</p>
      <div class="flex" style="flex-wrap:wrap">
        <button class="btn navy" onclick="printInvoice('${defFmt}')">🖨 Print (${defFmt === 'thermal' ? 'Thermal' : 'A4'} — Default)</button>
        <button class="btn" onclick="printInvoice('a4')">🖨 Print A4</button>
        <button class="btn" onclick="printInvoice('thermal')">🧾 Print Thermal (80mm)</button>
        <button class="btn ghost" onclick="downloadInvoice(${s.id},'${esc(s.invoice_no || '')}')">⬇ Download PDF</button>
        <button class="btn ghost" onclick="closeModal()">Close</button>
      </div>
      <div class="flex mt" style="gap:6px">
        <span class="muted small">Preview:</span>
        <button class="btn sm ${defFmt === 'a4' ? '' : 'ghost'}" onclick="setInvoicePreview('a4')">A4</button>
        <button class="btn sm ${defFmt === 'thermal' ? '' : 'ghost'}" onclick="setInvoicePreview('thermal')">Thermal 80mm</button>
      </div>
    </div>
    <div id="print-area">
      <div class="inv-layout inv-a4">
        <div class="inv-a4-head">
          <div><div class="inv-a4-company">${esc(c.name || '')}</div>${inv.header_text ? `<div class="inv-a4-sub">${esc(inv.header_text)}</div>` : ''}<div class="inv-a4-sub">${esc(addr)}</div><div class="inv-a4-sub">Phone: ${esc(c.phone || '-')}</div>${ntnLine}</div>
          <div class="inv-a4-title">TAX INVOICE</div>
        </div>
        <div class="inv-a4-meta">
          <div>Invoice: <b>${esc(s.invoice_no || '')}</b></div>
          <div>Date: ${esc(String(s.date || '').slice(0, 10))}</div>
          <div>Customer: ${esc(cust ? cust.name : 'Walk-in')}${cust && cust.phone ? ' — ' + esc(cust.phone) : ''}</div>
          <div>Payment: ${esc(s.payment_method || '')} &nbsp;·&nbsp; Status: ${esc(s.status || '')}</div>
        </div>
        <table class="inv-a4-table"><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Disc.</th><th class="num">Total</th></tr>${itemRowsA4}</table>
        <table class="inv-a4-totals">
          <tr><td>Subtotal</td><td class="num">${money2(s.subtotal)}</td></tr>
          <tr><td>Discount</td><td class="num">${money2(s.discount)}</td></tr>
          ${taxRowA4}
          <tr class="grand"><td>Total</td><td class="num">${money2(s.total)}</td></tr>
          <tr><td>Paid</td><td class="num">${money2(s.paid)}</td></tr>
          <tr><td>Balance</td><td class="num">${money2(Number(s.total || 0) - Number(s.paid || 0))}</td></tr>
        </table>
        <div class="inv-a4-foot">${esc(inv.footer_text || 'Thank you for your business.')}</div>
      </div>
      <div class="inv-layout inv-thermal">
        <div class="th-center"><b>${esc(c.name || '')}</b></div>
        ${inv.header_text ? `<div class="th-center">${esc(inv.header_text)}</div>` : ''}
        <div class="th-center">${esc(addr)}</div>
        <div class="th-center">Phone: ${esc(c.phone || '-')}</div>
        ${ntnLine ? `<div class="th-center">${ntnLine.replace(/<[^>]+>/g, '')}</div>` : ''}
        <div class="th-sep">--------------------------------</div>
        <div class="th-line"><span>Invoice</span><span>${esc(s.invoice_no || '')}</span></div>
        <div class="th-line"><span>Date</span><span>${esc(String(s.date || '').slice(0, 10))}</span></div>
        <div class="th-line"><span>Customer</span><span>${esc(cust ? cust.name : 'Walk-in')}</span></div>
        <div class="th-sep">--------------------------------</div>
        ${itemRowsTh}
        <div class="th-sep">--------------------------------</div>
        <div class="th-line"><span>Subtotal</span><span>${money2(s.subtotal)}</span></div>
        <div class="th-line"><span>Discount</span><span>${money2(s.discount)}</span></div>
        ${taxRowTh}
        <div class="th-line th-grand"><span>TOTAL</span><span>${money2(s.total)}</span></div>
        <div class="th-line"><span>Paid (${esc(s.payment_method || '')})</span><span>${money2(s.paid)}</span></div>
        <div class="th-line"><span>Balance</span><span>${money2(Number(s.total || 0) - Number(s.paid || 0))}</span></div>
        <div class="th-sep">--------------------------------</div>
        <div class="th-center">${esc(inv.footer_text || 'Thank you for your business.')}</div>
        <div class="th-center th-small">Generated by Pakistan CRM &amp; ERP</div>
      </div>
    </div>
  </div>`);
  // Keep the wide modal class for the A4 preview.
  const m = document.querySelector('#modal-root .modal');
  if (m) m.classList.add('wide');
}
function setInvoicePreview(format){
  const modal = document.querySelector('#invoice-modal');
  if (!modal) return;
  modal.dataset.preview = format;
  modal.querySelectorAll('.no-print .btn.sm').forEach(b => b.classList.add('ghost'));
  const btns = modal.querySelectorAll('.no-print .btn.sm');
  if (btns[format === 'a4' ? 0 : 1]) btns[format === 'a4' ? 0 : 1].classList.remove('ghost');
}
function printInvoice(format){
  const f = format === 'thermal' ? 'thermal' : 'a4';
  // @page size must match the printer paper: A4 full page, or 80mm receipt roll.
  const pageStyle = document.getElementById('print-page-style');
  if (f === 'thermal') {
    // Chromium ignores "@page { size: 80mm auto }", so measure the receipt and
    // set an exact page height — the roll is then cut to the content length.
    // Force the layout visible while measuring: under emulated print media the
    // print CSS may hide it (offsetHeight would read 0).
    setInvoicePreview('thermal');
    const th = document.querySelector('#print-area .inv-thermal');
    let px = 400;
    if (th) {
      th.style.setProperty('display', 'block', 'important');
      px = th.offsetHeight;
      th.style.removeProperty('display');
    }
    const mm = Math.max(80, Math.ceil(px * 25.4 / 96) + 6);
    if (pageStyle) pageStyle.textContent = `@page { size: 80mm ${mm}mm; margin: 0; }`;
  } else if (pageStyle) {
    pageStyle.textContent = '@page { size: A4; margin: 12mm; }';
  }
  document.body.dataset.printFormat = f;
  const cleanup = () => { delete document.body.dataset.printFormat; window.removeEventListener('afterprint', cleanup); };
  window.addEventListener('afterprint', cleanup);
  // Fallback: if afterprint never fires (some print dialogs), clear after 5s.
  setTimeout(() => { if (document.body.dataset.printFormat) delete document.body.dataset.printFormat; }, 5000);
  window.print();
}

/* ---------- Generic CRUD ---------- */
function canDelete(){ return ['owner', 'admin', 'manager'].includes(state.me?.user?.role); }
async function loadEntity(entity, q = ''){
  const r = await api(`/api/${entity}?limit=200${q ? '&q=' + encodeURIComponent(q) : ''}`);
  state.crud[entity] = { rows: r.rows || [], total: r.total || 0, q };
  return state.crud[entity];
}
function entityTableHTML(entity, title, opts = {}){
  const defs = ENTITY_DEFS[entity];
  const cache = state.crud[entity] || { rows: [], total: 0, q: '' };
  const cols = opts.columns || defs.filter(d => d[0] !== 'extra').map(d => d[0]);
  const head = cols.map(c => `<th>${esc(defs.find(d => d[0] === c)?.[1] || c)}</th>`).join('');
  const rows = cache.rows.map(r => {
    const tds = cols.map(c => {
      let v = r[c];
      if (c === 'balance' || c === 'amount' || c === 'cost' || c === 'price' || c === 'salary' || c === 'fee' || c === 'budget' || c === 'spent') v = fmt(v);
      else if (c === 'date' || c === 'joining_date' || c === 'expiry_date' || c === 'travel_date' || c === 'start_date' || c === 'end_date') v = esc(String(v || '').slice(0, 10));
      else if (c === 'active') v = Number(v) ? '<span class="badge green">Active</span>' : '<span class="badge grey">Inactive</span>';
      else if (c === 'status') v = `<span class="badge blue">${esc(v || '')}</span>`;
      else v = esc(v);
      return `<td>${v ?? '—'}</td>`;
    }).join('');
    return `<tr>${tds}<td style="white-space:nowrap"><button class="btn ghost sm" onclick="openEntityForm('${entity}',${r.id})">Edit</button> ${canDelete() ? `<button class="btn danger sm" onclick="deleteEntity('${entity}',${r.id})">Delete</button>` : ''}</td></tr>`;
  }).join('');
  return `<div class="flex spread mb">
      <div class="flex"><input id="q-${entity}" placeholder="Search…" value="${esc(cache.q)}" style="width:220px" onkeydown="if(event.key==='Enter')searchEntity('${entity}')">
      <button class="btn ghost" onclick="searchEntity('${entity}')">Search</button></div>
      <button class="btn" onclick="openEntityForm('${entity}')">+ Add ${esc(title)}</button>
    </div>
    <p class="muted small">${cache.total} record(s)</p>
    <div class="tbl-wrap"><table class="tbl"><tr>${head}<th>${esc(t('actions'))}</th></tr>${rows || `<tr><td colspan="${cols.length + 1}" class="muted">No records yet.</td></tr>`}</table></div>`;
}
async function searchEntity(entity){ const q = ($('#q-' + entity)?.value || '').trim(); await loadEntity(entity, q); renderClientPage(state.view); }
async function pageEntity(el, entity, title){
  await loadEntity(entity);
  el.innerHTML = `${pageHead(title, state.me.company.name)}<div class="panel">${entityTableHTML(entity, title)}</div>`;
}
function openEntityForm(entity, id){
  const defs = ENTITY_DEFS[entity];
  const row = id ? (state.crud[entity]?.rows || []).find(r => r.id === id) : null;
  if (id && !row) { toast('Record not found — refresh the list first', 'err'); return; }
  openModal(`<h2>${row ? 'Edit' : 'Add'} ${esc(MODULES[entity]?.label || entity)}</h2>
    <form onsubmit="saveEntity(event,'${entity}',${row ? row.id : 'null'})">
      <div class="form-grid">${defs.map(d => fieldHtml(d, row ? row[d[0]] : (d[0] === 'date' ? todayISO() : ''))).join('')}</div>
      <div class="actions"><button type="button" class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn" type="submit">Save</button></div>
    </form>`);
}
async function saveEntity(ev, entity, id){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  for (const k of Object.keys(b)) if (b[k] === '') delete b[k];
  try {
    if (id) await api(`/api/${entity}/${id}`, { method: 'PUT', body: JSON.stringify(b) });
    else await api(`/api/${entity}`, { method: 'POST', body: JSON.stringify(b) });
    closeModal(); toast('Saved', 'ok');
    await loadEntity(entity, state.crud[entity]?.q || '');
    renderClientPage(state.view);
  } catch (e) { toast(e.error || 'Save failed', 'err'); }
}
async function deleteEntity(entity, id){
  if (!confirm('Delete this record? This cannot be undone.')) return;
  try { await api(`/api/${entity}/${id}`, { method: 'DELETE' }); toast('Deleted', 'ok'); await loadEntity(entity, state.crud[entity]?.q || ''); renderClientPage(state.view); }
  catch (e) { toast(e.error || 'Delete failed', 'err'); }
}

/* ---------- Inventory ---------- */
async function pageInventory(el){
  const r = await api('/api/products?limit=500');
  const rows = r.rows || [];
  const lowOnly = el.dataset.low === '1';
  const shown = lowOnly ? rows.filter(p => Number(p.stock) <= Number(p.low_stock ?? 5)) : rows;
  const val = rows.reduce((s, p) => s + Number(p.stock || 0) * Number(p.cost || 0), 0);
  el.innerHTML = `${pageHead('Inventory', 'Stock value ' + fmt(val) + ' · ' + rows.length + ' products')}
  <div class="panel">
    <div class="flex mb"><button class="btn ${lowOnly ? 'ghost' : ''}" onclick="this.closest('.main').dataset.low='';renderClientPage('inventory')">All Stock</button>
    <button class="btn ${lowOnly ? '' : 'ghost'}" onclick="this.closest('.main').dataset.low='1';renderClientPage('inventory')">⚠️ Low Stock Only (${rows.filter(p => Number(p.stock) <= Number(p.low_stock ?? 5)).length})</button>
    <button class="btn ghost" onclick="goClient('products')">Manage Products →</button></div>
    <div class="tbl-wrap"><table class="tbl"><tr><th>Product</th><th>SKU / Barcode</th><th>Category</th><th class="num">Cost</th><th class="num">Price</th><th class="num">Stock</th><th>Batch</th><th>Expiry</th><th>Status</th></tr>
    ${shown.map(p => { const low = Number(p.stock) <= Number(p.low_stock ?? 5); const exp = p.expiry_date && new Date(p.expiry_date) < new Date(Date.now() + 30 * 864e5); return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.sku || '')}${p.barcode ? '<br><span class="muted small">' + esc(p.barcode) + '</span>' : ''}</td><td>${esc(p.category || '')}</td><td class="num">${fmt(p.cost)}</td><td class="num">${fmt(p.price)}</td><td class="num"><b>${fmtN(p.stock)}</b></td><td>${esc(p.batch_no || '')}</td><td>${esc(p.expiry_date || '')}</td><td>${low ? '<span class="badge red">Low Stock</span>' : ''} ${exp ? '<span class="badge amber">Expiring</span>' : ''} ${!low && !exp ? '<span class="badge green">OK</span>' : ''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No products yet.</td></tr>'}</table></div>
  </div>`;
}

/* ---------- Industry modules (generic CRUD tables) ---------- */
async function pageIndustry(el, moduleId){
  const entity = INDUSTRY_ENTITY[moduleId];
  if (!entity) {
    el.innerHTML = `${pageHead(moduleLabel(moduleId))}<div class="panel"><p class="muted">The <b>${esc(moduleLabel(moduleId))}</b> module is enabled for your business type, but it has no separate data table in this version — its data flows through Sales, Customers and Products. If you need a dedicated ${esc(moduleLabel(moduleId))} register, ask Super Admin.</p></div>`;
    return;
  }
  await loadEntity(entity);
  el.innerHTML = `${pageHead(moduleLabel(moduleId), state.me.company.name)}<div class="panel">${entityTableHTML(entity, moduleLabel(moduleId))}</div>`;
}

/* ---------- POS / New Sale ---------- */
async function pagePOS(el){
  const [custs, prods, branches] = await Promise.all([
    api('/api/customers?limit=500').catch(() => ({ rows: [] })),
    api('/api/products?limit=500').catch(() => ({ rows: [] })),
    api('/api/branches').catch(() => ({ branches: [{ id: 1, name: 'Main Branch' }] })),
  ]);
  state._posData = { customers: custs.rows || [], products: (prods.rows || []).filter(p => Number(p.stock) > 0), branches: branches.branches || [{ id: 1, name: 'Main Branch' }] };
  if (!state.pos.rows.length) state.pos.rows = [{ product_id: '', qty: 1, price: '', discount: 0 }];
  const s = state.pos;
  const taxRate = parseFloat(state.me.settings?.sales_tax_rate || '0');
  el.innerHTML = `${pageHead('POS / Billing', 'New Sale')}
  ${s.lastSale ? `<div class="panel" style="border:2px solid var(--green)"><h2>✅ Sale Saved — ${esc(s.lastSale.invoice_no)}</h2>
    <p>Total <b>${fmt(s.lastSale.total)}</b> · Paid <b>${fmt(s.lastSale.paid)}</b> · Status <b>${esc(s.lastSale.status)}</b></p>
    <button class="btn" onclick="downloadInvoice(${s.lastSale.sale_id},'${esc(s.lastSale.invoice_no)}')">⬇ Download PDF Invoice</button>
    <button class="btn" onclick="viewInvoice(${s.lastSale.sale_id})">🖨 Print Invoice (A4 / Thermal)</button>
    <button class="btn ghost" onclick="state.pos.lastSale=null;state.pos.rows=[{product_id:'',qty:1,price:'',discount:0}];renderClientPage('pos')">New Sale</button></div>` : ''}
  <div class="panel"><form onsubmit="submitSale(event)">
    <div class="form-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">
      <div class="form-row"><label>Customer</label><select id="pos-cust"><option value="">Walk-in Customer</option>${state._posData.customers.map(c => `<option value="${c.id}"${String(s.customer_id) === String(c.id) ? ' selected' : ''}>${esc(c.name)}${c.phone ? ' — ' + esc(c.phone) : ''}</option>`).join('')}</select></div>
      <div class="form-row"><label>Branch</label><select id="pos-branch">${state._posData.branches.map(b => `<option value="${b.id}"${Number(s.branch_id) === Number(b.id) ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Payment Method</label><select id="pos-method">${(state.meta?.payment_methods || ['Cash']).map(m => `<option${s.method === m ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Date</label><input type="date" id="pos-date" value="${todayISO()}"></div>
    </div>
    <h3>Items</h3>
    <div id="pos-rows">${s.rows.map((r, i) => posRowHTML(i, r)).join('')}</div>
    <button type="button" class="btn ghost sm" onclick="posAddRow()">+ Add Item</button>
    <div class="totals mt" id="pos-totals"></div>
    <div class="form-grid mt" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
      <div class="form-row"><label>Discount (PKR)</label><input type="number" step="any" min="0" id="pos-discount" value="${s.discount}" oninput="state.pos.discount=this.value;posTotals()"></div>
      <div class="form-row"><label>Amount Paid (PKR)</label><input type="number" step="any" min="0" id="pos-paid" value="${s.paid}" oninput="state.pos.paid=this.value;posTotals()"></div>
    </div>
    <p class="muted small">Sales tax ${taxRate}% (set by Super Admin) is applied automatically. Stock is reduced when the sale is saved.</p>
    <div class="flex"><button class="btn navy" type="submit">💾 Save Sale</button><button type="button" class="btn ghost" onclick="state.pos.rows=[{product_id:'',qty:1,price:'',discount:0}];state.pos.discount=0;state.pos.paid=0;renderClientPage('pos')">Clear</button></div>
  </form></div>`;
  posTotals();
}
function posRowHTML(i, r){
  const prods = state._posData.products;
  const p = prods.find(x => String(x.id) === String(r.product_id));
  return `<div class="pos-row" data-i="${i}">
    <select onchange="posPickProduct(${i},this.value)"><option value="">— Select product —</option>${prods.map(x => `<option value="${x.id}"${String(r.product_id) === String(x.id) ? ' selected' : ''}>${esc(x.name)} — ${fmt(x.price)} (stock ${fmtN(x.stock)})</option>`).join('')}</select>
    <input type="number" step="any" min="0.01" value="${r.qty}" placeholder="Qty" oninput="posSet(${i},'qty',this.value)" title="Quantity">
    <input type="number" step="any" min="0" value="${r.price === '' && p ? p.price : r.price}" placeholder="Price" oninput="posSet(${i},'price',this.value)" title="Price">
    <input type="number" step="any" min="0" value="${r.discount || 0}" placeholder="Disc." oninput="posSet(${i},'discount',this.value)" title="Line discount">
    <button type="button" class="btn danger sm" onclick="posDelRow(${i})" title="Remove">✕</button>
  </div>`;
}
function posAddRow(){ state.pos.rows.push({ product_id: '', qty: 1, price: '', discount: 0 }); renderClientPage('pos'); }
function posDelRow(i){ state.pos.rows.splice(i, 1); if (!state.pos.rows.length) state.pos.rows.push({ product_id: '', qty: 1, price: '', discount: 0 }); renderClientPage('pos'); }
function posPickProduct(i, pid){ const p = state._posData.products.find(x => String(x.id) === String(pid)); state.pos.rows[i].product_id = pid; state.pos.rows[i].price = p ? p.price : ''; posTotals(); const sel = document.querySelectorAll('#pos-rows .pos-row')[i]; if (sel) { const priceInput = sel.querySelectorAll('input')[1]; if (priceInput && p) priceInput.value = p.price; } }
function posSet(i, k, v){ state.pos.rows[i][k] = v; posTotals(); }
function posCalc(){
  const taxRate = parseFloat(state.me.settings?.sales_tax_rate || '0');
  let sub = 0;
  for (const r of state.pos.rows) { const q = parseFloat(r.qty || 0), pr = parseFloat(r.price || 0), d = parseFloat(r.discount || 0); sub += q * pr - d; }
  const disc = parseFloat(state.pos.discount || 0);
  const tax = Math.max(0, sub - disc) * taxRate / 100;
  const total = sub - disc + tax;
  return { sub, disc, tax, total, taxRate };
}
function posTotals(){
  const c = posCalc(); const el = $('#pos-totals'); if (!el) return;
  el.innerHTML = `<div class="line"><span>Subtotal</span><b>${fmt(c.sub)}</b></div><div class="line"><span>Discount</span><b>− ${fmt(c.disc)}</b></div><div class="line"><span>Sales Tax (${c.taxRate}%)</span><b>${fmt(c.tax)}</b></div><div class="line grand"><span>Total</span><span>${fmt(c.total)}</span></div><div class="line"><span>Amount Paid</span><b>${fmt(state.pos.paid || 0)}</b></div><div class="line"><span>Balance Due</span><b>${fmt(Math.max(0, c.total - parseFloat(state.pos.paid || 0)))}</b></div>`;
}
async function submitSale(ev){
  ev.preventDefault();
  const c = posCalc();
  const items = state.pos.rows.filter(r => r.product_id).map(r => ({ product_id: Number(r.product_id), qty: parseFloat(r.qty || 1), price: parseFloat(r.price || 0), discount: parseFloat(r.discount || 0) }));
  if (!items.length) return toast('Add at least one product', 'err');
  const paid = parseFloat(state.pos.paid || 0);
  if (paid > c.total) return toast('Paid amount cannot exceed total', 'err');
  const body = { customer_id: $('#pos-cust').value ? Number($('#pos-cust').value) : null, branch_id: Number($('#pos-branch').value || 1), items, discount: parseFloat(state.pos.discount || 0), paid, payment_method: $('#pos-method').value, date: $('#pos-date').value };
  try {
    const data = await api('/api/sales', { method: 'POST', body: JSON.stringify(body) });
    state.pos.lastSale = data;
    state.pos.rows = [{ product_id: '', qty: 1, price: '', discount: 0 }]; state.pos.discount = 0; state.pos.paid = 0;
    toast('Sale saved — ' + data.invoice_no, 'ok');
    renderClientPage('pos');
  } catch (e) { toast(e.error || 'Sale failed', 'err'); }
}

/* ---------- Sales list (via Sales Report — no separate list endpoint exists) ---------- */
async function pageSalesList(el){
  const range = el.dataset.range || 'month';
  const r = await api(`/api/reports/sales?range=${range}`);
  const rep = r.report;
  el.innerHTML = `${pageHead('Sales', 'All invoices — from the live Sales Report')}
  <div class="panel">
    <div class="flex mb">${RANGES.filter(x => x[0] !== 'custom').map(x => `<button class="btn ${range === x[0] ? '' : 'ghost'} sm" onclick="this.closest('.main').dataset.range='${x[0]}';renderClientPage('sales')">${x[1]}</button>`).join('')}
    <button class="btn ghost sm" onclick="goClient('pos')">+ New Sale (POS)</button></div>
    <div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">${Object.entries(rep.totals || {}).map(([k, v]) => `<div class="stat"><div class="lbl">${esc(k)}</div><div class="val" style="font-size:19px">${typeof v === 'number' ? fmt(v) : esc(v)}</div></div>`).join('')}</div>
    ${reportTableHTML(rep)}
    <p class="muted small">Open any invoice from the Dashboard → Recent Sales (View / Print) or right after saving a sale in POS — print A4, print Thermal (80mm receipt), or download the PDF.</p>
  </div>`;
}
function reportTableHTML(rep){
  if (!rep || !rep.rows || !rep.rows.length) return '<p class="muted">No records in this range.</p>';
  const cols = rep.columns || Object.keys(rep.rows[0]);
  return `<div class="tbl-wrap"><table class="tbl"><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
  ${rep.rows.map(row => `<tr>${cols.map(c => { const v = row[c]; return `<td class="${typeof v === 'number' ? 'num' : ''}">${typeof v === 'number' ? fmtN(v) : esc(v)}</td>`; }).join('')}</tr>`).join('')}</table></div>`;
}

/* ---------- Purchases ---------- */
async function pagePurchases(el){
  const [sups, prods, branches, rep] = await Promise.all([
    api('/api/suppliers?limit=500').catch(() => ({ rows: [] })),
    api('/api/products?limit=500').catch(() => ({ rows: [] })),
    api('/api/branches').catch(() => ({ branches: [{ id: 1, name: 'Main Branch' }] })),
    api('/api/reports/purchases?range=month').catch(() => ({ report: null })),
  ]);
  state._purData = { suppliers: sups.rows || [], products: prods.rows || [], branches: branches.branches || [{ id: 1, name: 'Main Branch' }] };
  if (!state.purchase.rows.length) state.purchase.rows = [{ product_id: '', qty: 1, cost: '', batch_no: '', expiry_date: '' }];
  const p = state.purchase;
  const total = p.rows.reduce((s, r) => s + parseFloat(r.qty || 0) * parseFloat(r.cost || 0), 0);
  el.innerHTML = `${pageHead('Purchases', 'Buy stock — quantities are added to inventory on save')}
  <div class="panel"><form onsubmit="submitPurchase(event)">
    <div class="form-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">
      <div class="form-row"><label>Supplier *</label><select id="pur-sup" required><option value="">— Select supplier —</option>${state._purData.suppliers.map(s2 => `<option value="${s2.id}"${String(p.supplier_id) === String(s2.id) ? ' selected' : ''}>${esc(s2.name)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Branch</label><select id="pur-branch">${state._purData.branches.map(b => `<option value="${b.id}"${Number(p.branch_id) === Number(b.id) ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Payment Method</label><select id="pur-method">${(state.meta?.payment_methods || ['Cash']).map(m => `<option${p.method === m ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Date</label><input type="date" id="pur-date" value="${todayISO()}"></div>
    </div>
    <h3>Items</h3>
    <div id="pur-rows">${p.rows.map((r, i) => {
      const prod = state._purData.products.find(x => String(x.id) === String(r.product_id));
      return `<div class="pos-row" style="grid-template-columns:2fr 80px 110px 130px 130px 36px">
        <select onchange="purPick(${i},this.value)"><option value="">— Select product —</option>${state._purData.products.map(x => `<option value="${x.id}"${String(r.product_id) === String(x.id) ? ' selected' : ''}>${esc(x.name)} — cost ${fmt(x.cost)}</option>`).join('')}</select>
        <input type="number" step="any" min="0.01" value="${r.qty}" placeholder="Qty" oninput="state.purchase.rows[${i}].qty=this.value;purTotals()">
        <input type="number" step="any" min="0" value="${r.cost === '' && prod ? prod.cost : r.cost}" placeholder="Cost" oninput="state.purchase.rows[${i}].cost=this.value;purTotals()">
        <input type="text" value="${esc(r.batch_no || '')}" placeholder="Batch No." oninput="state.purchase.rows[${i}].batch_no=this.value">
        <input type="date" value="${esc(r.expiry_date || '')}" oninput="state.purchase.rows[${i}].expiry_date=this.value" title="Expiry date">
        <button type="button" class="btn danger sm" onclick="purDel(${i})">✕</button></div>`; }).join('')}</div>
    <button type="button" class="btn ghost sm" onclick="state.purchase.rows.push({product_id:'',qty:1,cost:'',batch_no:'',expiry_date:''});renderClientPage('purchases')">+ Add Item</button>
    <div class="totals mt"><div class="line"><span>Subtotal</span><b id="pur-total">${fmt(total)}</b></div>
    <div class="line"><span>Discount</span><span><input type="number" step="any" min="0" style="width:120px;text-align:right" value="${p.discount}" oninput="state.purchase.discount=this.value;purTotals()"></span></div>
    <div class="line"><span>Amount Paid</span><span><input type="number" step="any" min="0" style="width:120px;text-align:right" value="${p.paid}" oninput="state.purchase.paid=this.value"></span></div></div>
    <div class="flex mt"><button class="btn navy" type="submit">💾 Save Purchase</button></div>
  </form></div>
  <div class="panel"><h2>Recent Purchases (this month)</h2>${reportTableHTML(rep?.report)}<p class="muted small">Full purchase history: Reports → Purchase Report.</p></div>`;
}
function purPick(i, pid){ const p = state._purData.products.find(x => String(x.id) === String(pid)); state.purchase.rows[i].product_id = pid; state.purchase.rows[i].cost = p ? p.cost : ''; purTotals(); renderClientPage('purchases'); }
function purDel(i){ state.purchase.rows.splice(i, 1); if (!state.purchase.rows.length) state.purchase.rows.push({ product_id: '', qty: 1, cost: '', batch_no: '', expiry_date: '' }); renderClientPage('purchases'); }
function purTotals(){ const t = state.purchase.rows.reduce((s, r) => s + parseFloat(r.qty || 0) * parseFloat(r.cost || 0), 0); const el = $('#pur-total'); if (el) el.textContent = fmt(t - parseFloat(state.purchase.discount || 0)); }
async function submitPurchase(ev){
  ev.preventDefault();
  const items = state.purchase.rows.filter(r => r.product_id).map(r => ({ product_id: Number(r.product_id), qty: parseFloat(r.qty || 1), cost: parseFloat(r.cost || 0), batch_no: r.batch_no || undefined, expiry_date: r.expiry_date || undefined }));
  if (!items.length) return toast('Add at least one product', 'err');
  const sup = $('#pur-sup').value;
  if (!sup) return toast('Select a supplier', 'err');
  const body = { supplier_id: Number(sup), branch_id: Number($('#pur-branch').value || 1), items, discount: parseFloat(state.purchase.discount || 0), paid: parseFloat(state.purchase.paid || 0), payment_method: $('#pur-method').value, date: $('#pur-date').value };
  try {
    const data = await api('/api/purchases', { method: 'POST', body: JSON.stringify(body) });
    state.purchase.rows = [{ product_id: '', qty: 1, cost: '', batch_no: '', expiry_date: '' }]; state.purchase.discount = 0; state.purchase.paid = 0;
    toast('Purchase saved — stock updated', 'ok');
    renderClientPage('purchases');
  } catch (e) { toast(e.error || 'Purchase failed', 'err'); }
}

/* ---------- Accounting ---------- */
async function pageAccounting(el){
  await loadEntity('expenses');
  const [custs, sups] = await Promise.all([
    api('/api/customers?limit=500').catch(() => ({ rows: [] })),
    api('/api/suppliers?limit=500').catch(() => ({ rows: [] })),
  ]);
  state._acct = { customers: custs.rows || [], suppliers: sups.rows || [] };
  let cf = null;
  try { cf = (await api('/api/reports/cash_flow?range=month')).report; } catch (e) { /* report may be disabled */ }
  el.innerHTML = `${pageHead('Accounting', 'Expenses, payments & cash flow')}
  <div class="grid2">
    <div class="panel"><h2>💸 Expenses</h2>${entityTableHTML('expenses', 'Expense', { columns: ['title', 'category', 'amount', 'date', 'note'] })}</div>
    <div>
      <div class="panel"><h2>💰 Receive / Pay (Udhar)</h2>
        <form onsubmit="submitPayment(event)">
          <div class="form-row"><label>Direction *</label><select name="direction"><option value="in">Receive from Customer (money in)</option><option value="out">Pay Supplier (money out)</option></select></div>
          <div class="form-row"><label>Party Type *</label><select name="party_type" onchange="acctPartyChange(this.value)"><option value="customer">Customer</option><option value="supplier">Supplier</option></select></div>
          <div class="form-row"><label>Party *</label><select name="party_id" id="acct-party">${state._acct.customers.map(c => `<option value="${c.id}">${esc(c.name)} — balance ${fmt(c.balance)}</option>`).join('')}</select></div>
          <div class="form-row"><label>Amount (PKR) *</label><input type="number" step="any" min="0.01" name="amount" required></div>
          <div class="form-row"><label>Method *</label><select name="method">${(state.meta?.payment_methods || ['Cash']).map(m => `<option>${esc(m)}</option>`).join('')}</select></div>
          <div class="form-row"><label>Reference</label><input name="ref" placeholder="e.g. invoice no. / receipt no."></div>
          <div class="form-row"><label>Date *</label><input type="date" name="date" value="${todayISO()}" required></div>
          <input type="hidden" name="type" value="receipt">
          <button class="btn" type="submit">Save Payment</button>
        </form>
        <p class="muted small mt">Customer/supplier balances update automatically.</p>
      </div>
      <div class="panel"><h2>📊 Cash Flow (this month)</h2>${cf ? reportTableHTML(cf) + `<div class="flex mt">${Object.entries(cf.totals || {}).map(([k, v]) => `<span class="badge blue">${esc(k)}: ${typeof v === 'number' ? fmt(v) : esc(v)}</span>`).join('')}</div>` : '<p class="muted">Cash Flow report is disabled for your company by Super Admin.</p>'}</div>
    </div>
  </div>`;
}
function acctPartyChange(type){
  const list = type === 'supplier' ? state._acct.suppliers : state._acct.customers;
  $('#acct-party').innerHTML = list.map(c => `<option value="${c.id}">${esc(c.name)} — balance ${fmt(c.balance)}</option>`).join('');
}
async function submitPayment(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  b.amount = parseFloat(b.amount); b.party_id = Number(b.party_id);
  b.type = b.direction === 'in' ? 'sale' : 'purchase';
  try { await api('/api/payments/receive', { method: 'POST', body: JSON.stringify(b) }); toast('Payment recorded', 'ok'); renderClientPage('accounting'); }
  catch (e) { toast(e.error || 'Payment failed', 'err'); }
}

/* ---------- Reports ---------- */
async function pageReports(el){
  const rep = state.report;
  const [branches, custs, sups] = await Promise.all([
    api('/api/branches').catch(() => ({ branches: [] })),
    api('/api/customers?limit=500').catch(() => ({ rows: [] })),
    api('/api/suppliers?limit=500').catch(() => ({ rows: [] })),
  ]);
  state._repOpts = { branches: branches.branches || [], customers: custs.rows || [], suppliers: sups.rows || [] };
  const enabled = state.me.report_settings?.enabled_reports;
  const available = REPORTS.filter(([id]) => !enabled || enabled.includes(id));
  el.innerHTML = `${pageHead('Reports', 'Live data — pick a report, range and filters, then export')}
  <div class="panel">
    <div class="form-grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
      <div class="form-row"><label>Report</label><select id="rep-name">${available.map(([id, n]) => `<option value="${id}"${rep.name === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Range</label><select id="rep-range" onchange="repRangeChange(this.value)">${RANGES.map(([id, n]) => `<option value="${id}"${rep.range === id ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="form-row ${rep.range === 'custom' ? '' : 'hidden'}" id="rep-from-wrap"><label>From</label><input type="date" id="rep-from" value="${rep.from || todayISO()}"></div>
      <div class="form-row ${rep.range === 'custom' ? '' : 'hidden'}" id="rep-to-wrap"><label>To</label><input type="date" id="rep-to" value="${rep.to || todayISO()}"></div>
      <div class="form-row"><label>Branch</label><select id="rep-branch"><option value="">All branches</option>${state._repOpts.branches.map(b => `<option value="${b.id}"${String(rep.branch_id) === String(b.id) ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Customer</label><select id="rep-cust"><option value="">All customers</option>${state._repOpts.customers.map(c => `<option value="${c.id}"${String(rep.customer_id) === String(c.id) ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="form-row"><label>Supplier</label><select id="rep-sup"><option value="">All suppliers</option>${state._repOpts.suppliers.map(s2 => `<option value="${s2.id}"${String(rep.supplier_id) === String(s2.id) ? ' selected' : ''}>${esc(s2.name)}</option>`).join('')}</select></div>
    </div>
    <div class="flex">
      <button class="btn navy" onclick="runReport()">Run Report</button>
      <button class="btn ghost" onclick="exportReport('csv')">Export CSV</button>
      <button class="btn ghost" onclick="exportReport('xlsx')">Export Excel</button>
      <button class="btn ghost" onclick="exportReport('pdf')">Export PDF</button>
    </div>
    ${enabled ? `<p class="muted small mt">Enabled reports for your company: ${available.map(a => a[1]).join(', ')}.</p>` : ''}
    <div id="rep-out" class="mt">${rep.data ? `<h3>${esc(rep.data.title || '')}</h3><div class="flex mb">${Object.entries(rep.data.totals || {}).map(([k, v]) => `<span class="badge navy">${esc(k)}: ${typeof v === 'number' ? fmt(v) : esc(v)}</span>`).join('')}</div>${reportTableHTML(rep.data)}` : '<p class="muted">Choose a report and press Run Report.</p>'}</div>
  </div>`;
}
function repRangeChange(v){ state.report.range = v; const f = $('#rep-from-wrap'), tt = $('#rep-to-wrap'); if (f) f.classList.toggle('hidden', v !== 'custom'); if (tt) tt.classList.toggle('hidden', v !== 'custom'); }
function reportQuery(){
  const r = state.report;
  r.name = $('#rep-name').value; r.range = $('#rep-range').value;
  r.from = $('#rep-from')?.value || ''; r.to = $('#rep-to')?.value || '';
  r.branch_id = $('#rep-branch').value; r.customer_id = $('#rep-cust').value; r.supplier_id = $('#rep-sup').value;
  const q = new URLSearchParams({ range: r.range });
  if (r.range === 'custom') { q.set('from', r.from); q.set('to', r.to); }
  if (r.branch_id) q.set('branch_id', r.branch_id);
  if (r.customer_id) q.set('customer_id', r.customer_id);
  if (r.supplier_id) q.set('supplier_id', r.supplier_id);
  return q.toString();
}
async function runReport(){
  try {
    const qs = reportQuery();
    const data = await api(`/api/reports/${state.report.name}?${qs}`);
    state.report.data = data.report;
    renderClientPage('reports');
  } catch (e) { toast(e.error || 'Report failed', 'err'); }
}
async function exportReport(fmt){
  try {
    const qs = reportQuery();
    await apiDownload(`/api/reports/${state.report.name}/export?format=${fmt}&${qs}`, `${state.report.name}-${state.report.range}.${fmt === 'xlsx' ? 'xlsx' : fmt}`);
    toast('Export downloaded', 'ok');
  } catch (e) { toast(e.error || 'Export failed', 'err'); }
}

/* ---------- Settings (client: read-only + language + change password) ---------- */
async function pageSettings(el){
  const s = await api('/api/settings');
  const st = s.settings || {};
  const inv = await api('/api/invoice-settings').catch(() => ({}));
  const perms = await api('/api/role-permissions').catch(() => ({}));
  const fields = [['company_name','Company Name'],['business_type','Business Type'],['currency','Currency'],['language','Language'],['sales_tax_rate','Sales Tax %'],['withholding_tax_rate','Withholding Tax %'],['financial_year_start','Financial Year Start'],['invoice_prefix','Invoice Prefix'],['logo','Logo URL'],['phone','Phone'],['address','Address'],['city','City'],['province','Province'],['ntn','NTN'],['strn','STRN']];
  el.innerHTML = `${pageHead('Settings', 'Company configuration')}
  <div class="note">🔒 <b>Only Super Admin can change these settings.</b> All fields below are read-only for company users. Contact your Super Admin to change company name, currency, tax rates, invoice settings, modules or branding.</div>
  <div class="panel"><h2>Company Settings (read-only)</h2>
    <div class="form-grid">${fields.map(([k, lbl]) => `<div class="form-row"><label>${esc(lbl)}</label><input value="${esc(st[k] ?? '')}" readonly></div>`).join('')}</div>
  </div>
  <div class="grid2">
    <div class="panel"><h2>🌐 Language</h2>
      <p class="muted small">Changes the app language (navigation and buttons). Saved to your company settings.</p>
      <div class="flex">${langToggleHTML()}</div>
      <h2 class="mt">🧾 Invoice Settings (read-only)</h2>
      <dl class="kv">
        <dt>Template</dt><dd>${esc(inv.invoice_settings?.template || 'standard')}</dd>
        <dt>Header Text</dt><dd>${esc(inv.invoice_settings?.header_text || '')}</dd>
        <dt>Footer Text</dt><dd>${esc(inv.invoice_settings?.footer_text || '')}</dd>
        <dt>Show Tax Lines</dt><dd>${inv.invoice_settings?.show_tax_lines === false ? 'No' : 'Yes'}</dd>
        <dt>Show NTN</dt><dd>${inv.invoice_settings?.show_ntn === false ? 'No' : 'Yes'}</dd>
        <dt>Default Print Format</dt><dd>${(inv.invoice_settings?.default_print_format || 'a4') === 'thermal' ? 'Thermal (80mm receipt)' : 'A4 (full-page invoice)'}</dd>
      </dl>
    </div>
    <div class="panel"><h2>🔐 Change My Password</h2>
      <form onsubmit="changeMyPassword(event)">
        <div class="form-row"><label>Current Password *</label><input type="password" name="current_password" required></div>
        <div class="form-row"><label>New Password * (min 4 characters)</label><input type="password" name="new_password" minlength="4" required></div>
        <div class="form-row"><label>Display Name (optional)</label><input name="new_name" placeholder="Leave blank to keep current name"></div>
        <button class="btn" type="submit">Change Password</button>
      </form>
      <h2 class="mt">👥 My Role Permissions (read-only)</h2>
      <p class="muted small">Your role: <b>${esc(state.me.user?.role || '')}</b>. Role permissions are set by Super Admin.</p>
      ${perms.permissions ? Object.entries(perms.permissions).map(([role, mods]) => `<p class="small"><b>${esc(role)}:</b> ${Array.isArray(mods) ? mods.map(m => esc(MODULES[m]?.label || m)).join(', ') : esc(mods)}</p>`).join('') : '<p class="muted small">No role-permission matrix returned.</p>'}
    </div>
  </div>`;
}
async function changeMyPassword(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  if (!b.new_name) delete b.new_name;
  try { await api('/api/profile/change-password', { method: 'POST', body: JSON.stringify(b) }); toast('Password updated', 'ok'); ev.target.reset(); }
  catch (e) { toast(e.error || 'Could not change password', 'err'); }
}

/* ---------- Branches / Users (client read-only) ---------- */
async function pageBranches(el){
  const r = await api('/api/branches');
  el.innerHTML = `${pageHead('Branches', 'Branch list — read-only')}
  <div class="note">🔒 <b>Only Super Admin can change this.</b> Branches are managed from the Super Admin console.</div>
  <div class="panel"><div class="tbl-wrap"><table class="tbl"><tr><th>ID</th><th>Name</th><th>City</th><th>Address</th><th>Phone</th><th>Main</th></tr>
  ${(r.branches || []).map(b => `<tr><td>${b.id}</td><td><b>${esc(b.name)}</b></td><td>${esc(b.city || '')}</td><td>${esc(b.address || '')}</td><td>${esc(b.phone || '')}</td><td>${b.is_main ? '<span class="badge green">Main</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No branches.</td></tr>'}</table></div></div>`;
}
async function pageUsersReadOnly(el){
  const perms = await api('/api/role-permissions').catch(() => ({}));
  el.innerHTML = `${pageHead('Users & Roles', 'Read-only for company users')}
  <div class="note">🔒 <b>Only Super Admin can change this.</b> Users, roles and permissions are managed from the Super Admin console.</div>
  <div class="panel"><h2>Role → Module Permissions</h2>
  ${perms.permissions ? Object.entries(perms.permissions).map(([role, mods]) => `<div class="mb"><b>${esc(role)}</b><br><span class="small">${Array.isArray(mods) ? mods.map(m => `<span class="badge grey">${esc(MODULES[m]?.label || m)}</span>`).join(' ') : esc(mods)}</span></div>`).join('') : '<p class="muted">No permission matrix available.</p>'}
  </div>`;
}

/* ---------- Super Admin shell ---------- */
const SA_NAV = [['sa-dashboard','📊','Dashboard'],['sa-companies','🏢','Companies'],['sa-plans','💳','Plans'],['sa-licenses','🔑','Licenses'],['sa-audit','📜','Audit Log'],['sa-settings','⚙️','Settings']];
function renderSuperShell(){
  $('#app').innerHTML = `<div class="shell">
    <aside class="sidebar">
      <div class="side-brand"><div class="t">Super Admin</div><div class="s">Pakistan CRM &amp; ERP · Control Panel</div></div>
      <div class="side-user"><b>Super Admin</b>Platform owner</div>
      <nav class="side-nav">
        ${SA_NAV.map(([id, ic, lbl]) => `<button class="${state.view === id ? 'active' : ''}" onclick="goSuper('${id}')"><span class="ic">${ic}</span><span class="lb">${esc(t(lbl.toLowerCase().replace(/ /g, '_')) !== lbl.toLowerCase().replace(/ /g, '_') ? t(lbl.toLowerCase().replace(/ /g, '_')) : lbl)}</span></button>`).join('')}
      </nav>
      <div class="side-foot"><div class="flex spread" style="margin-bottom:8px">${langToggleHTML()}</div><button class="btn ghost block" onclick="logout()"><span>🚪</span><span>${esc(t('logout'))}</span></button></div>
    </aside>
    <main class="main" id="page"></main>
  </div>`;
  renderSuperPage(state.view);
}
function goSuper(view){ state.view = view; state.saCompany = null; renderSuperShell(); }
async function renderSuperPage(view){
  const el = $('#page'); if (!el) return;
  el.innerHTML = '<p class="muted">Loading…</p>';
  try {
    if (view === 'sa-dashboard') await saDashboard(el);
    else if (view === 'sa-companies') await saCompanies(el);
    else if (view === 'sa-company') await saCompanyDetail(el);
    else if (view === 'sa-plans') await saPlans(el);
    else if (view === 'sa-licenses') await saLicenses(el);
    else if (view === 'sa-audit') await saAudit(el);
    else if (view === 'sa-settings') await saSettings(el);
    else el.innerHTML = '<div class="error">Unknown page.</div>';
  } catch (e) { el.innerHTML = `<div class="error">${esc(e.error || 'Failed to load page')}</div>`; }
}
async function saDashboard(el){
  const s = await api('/api/super-admin/stats');
  const byStatus = {};
  (s.by_status || []).forEach(x => byStatus[x.license_status] = x.n);
  const licBy = {};
  (s.licenses || []).forEach(x => licBy[x.status] = x.n);
  el.innerHTML = `${pageHead('Super Admin Dashboard', 'Platform overview')}
  <div class="cards">
    <div class="stat"><div class="lbl">Total Companies</div><div class="val">${s.total_companies}</div></div>
    <div class="stat"><div class="lbl">Trial</div><div class="val">${byStatus.trial || 0}</div></div>
    <div class="stat"><div class="lbl">Active</div><div class="val">${byStatus.active || 0}</div></div>
    <div class="stat"><div class="lbl">Suspended</div><div class="val">${byStatus.suspended || 0}</div></div>
    <div class="stat"><div class="lbl">Licenses Generated</div><div class="val">${licBy.generated || 0}</div></div>
    <div class="stat"><div class="lbl">Licenses Used</div><div class="val">${licBy.used || 0}</div></div>
  </div>
  <div class="panel"><h2>Recent Companies</h2>
    <div class="tbl-wrap"><table class="tbl"><tr><th>Company ID</th><th>Name</th><th>Business Type</th><th>Plan</th><th>Status</th><th>License Expiry</th><th></th></tr>
    ${(s.recent || []).map(c => `<tr><td class="mono">${esc(c.id)}</td><td><b>${esc(c.name)}</b></td><td>${esc(c.business_type)}</td><td>${esc(c.plan_id)}</td><td>${statusBadge(c.license_status)}</td><td>${c.license_expires_at ? esc(new Date(c.license_expires_at).toLocaleDateString('en-GB')) : (c.license_status === 'active' ? '♾️ Lifetime' : '—')}</td><td><button class="btn ghost sm" onclick="openCompany('${esc(c.id)}')">Manage →</button></td></tr>`).join('')}</table></div>
  </div>`;
}
function statusBadge(st){
  const map = { active: 'green', trial: 'blue', suspended: 'red', expired: 'red' };
  return `<span class="badge ${map[st] || 'grey'}">${esc(st || '')}</span>`;
}
async function saCompanies(el){
  const r = await api('/api/super-admin/companies');
  const list = r.companies || [];
  el.innerHTML = `${pageHead('Companies', list.length + ' registered')}
  <div class="panel"><div class="tbl-wrap"><table class="tbl"><tr><th>Company ID</th><th>Name</th><th>Owner</th><th>Business Type</th><th>Plan</th><th>Status</th><th>License Expiry</th><th>Modules</th><th></th></tr>
  ${list.map(c => `<tr><td class="mono">${esc(c.id)}</td><td><b>${esc(c.name)}</b><br><span class="muted small">${esc(c.email || '')}</span></td><td>${esc(c.owner_name || '')}</td><td>${esc(c.business_type)}</td><td>${esc(c.plan_id)}</td><td>${statusBadge(c.license_status)}</td><td>${c.license_expires_at ? esc(new Date(c.license_expires_at).toLocaleDateString('en-GB')) : (c.license_status === 'active' ? '♾️ Lifetime' : '—')}</td><td class="small">${(c.enabled_modules || []).length} modules</td><td><button class="btn ghost sm" onclick="openCompany('${esc(c.id)}')">Manage →</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">No companies yet.</td></tr>'}</table></div></div>`;
}
function openCompany(id){ state.saCompany = id; state.saCompanyTab = 'overview'; state.view = 'sa-company'; renderSuperShell(); }
async function saCompanyDetail(el){
  const id = state.saCompany;
  const d = await api(`/api/super-admin/companies/${id}`);
  const c = d.company, lic = d.license, counts = d.counts || {};
  const tab = state.saCompanyTab;
  const tabs = [['overview','Overview'],['license','License & Plan'],['invoice','Invoice Settings'],['settings','Company Settings'],['reports','Report Settings'],['roles','Role Permissions'],['users','Users'],['branches','Branches']];
  el.innerHTML = `${pageHead(c.name + ' (' + c.id + ')', c.business_type + ' · ' + c.email)}
  <p><button class="btn ghost sm" onclick="goSuper('sa-companies')">← All Companies</button></p>
  <div class="tabs">${tabs.map(([tid, lbl]) => `<button class="${tab === tid ? 'active' : ''}" onclick="state.saCompanyTab='${tid}';renderSuperPage('sa-company')">${lbl}</button>`).join('')}</div>
  <div id="sa-c-body"></div>`;
  const body = $('#sa-c-body');
  if (tab === 'overview') {
    body.innerHTML = `<div class="cards">
      ${Object.entries(counts).map(([k, v]) => `<div class="stat"><div class="lbl">${esc(k)}</div><div class="val">${v}</div></div>`).join('')}
    </div>
    <div class="panel"><h2>Company Details</h2><dl class="kv">
      <dt>Company ID</dt><dd class="mono">${esc(c.id)}</dd><dt>Owner</dt><dd>${esc(c.owner_name || '')}</dd>
      <dt>Email</dt><dd>${esc(c.email || '')}</dd><dt>Phone</dt><dd>${esc(c.phone || '')}</dd>
      <dt>Address</dt><dd>${esc(c.address || '')}, ${esc(c.city || '')}, ${esc(c.province || '')}</dd>
      <dt>NTN / STRN</dt><dd>${esc(c.ntn || '—')} / ${esc(c.strn || '—')}</dd>
      <dt>Plan</dt><dd>${esc(c.plan_id)}</dd><dt>Status</dt><dd>${statusBadge(c.license_status)}</dd>
      <dt>Created</dt><dd>${dt(c.created_at)}</dd>
      ${c.suspended_reason ? `<dt>Suspended Reason</dt><dd>${esc(c.suspended_reason)}</dd>` : ''}
    </dl></div>
    <div class="panel"><h2>Rename Business</h2>
      <form onsubmit="saRename(event,'${esc(c.id)}')"><div class="flex"><input name="name" value="${esc(c.name)}" required style="max-width:320px"><button class="btn" type="submit">Rename</button></div></form></div>`;
  } else if (tab === 'license') {
    const plans = state.plans?.length ? state.plans : (await api('/api/super-admin/plans')).plans;
    state.plans = plans;
    body.innerHTML = `<div class="panel"><h2>License Status</h2><dl class="kv">
      <dt>Plan</dt><dd><b>${esc(lic?.plan_name || c.plan_id)}</b> ${licenseBadge(lic)}</dd>
      <dt>Status</dt><dd>${esc(lic?.license_status || '')}</dd>
      <dt>Expires</dt><dd>${lic?.is_lifetime ? '♾️ Lifetime — never expires' : (lic?.expires_at ? esc(new Date(lic.expires_at).toLocaleDateString('en-GB')) : '—')}</dd>
      <dt>Days Remaining</dt><dd>${lic?.is_lifetime ? '♾️ Lifetime' : (lic?.days_remaining == null ? '—' : lic.days_remaining)}</dd>
      <dt>Current Key</dt><dd class="mono">${esc(lic?.license_key || '—')}</dd></dl>
      <p class="muted small">Data is never deleted — suspending or expiring a license only locks access.</p></div>
    <div class="panel"><h2>Controls</h2>
      <div class="flex mb">
        ${c.license_status === 'suspended'
          ? `<button class="btn" onclick="saActivate('${esc(c.id)}')">✅ Activate Company</button>`
          : `<button class="btn danger" onclick="saSuspend('${esc(c.id)}')">⛔ Suspend Company</button>`}
        ${lic?.is_lifetime
          ? `<span class="muted small">♾️ Lifetime license — nothing to extend. Use Revoke on the key to end it.</span>`
          : `<form onsubmit="saExtend(event,'${esc(c.id)}')" class="flex"><input type="number" name="days" min="1" value="30" required style="width:90px" placeholder="Days"><button class="btn" type="submit">Extend License (days)</button></form>`}
      </div>
      <form onsubmit="saChangePlan(event,'${esc(c.id)}')" class="flex"><label style="margin:0">Change Plan</label><select name="plan_id">${plans.map(p => `<option value="${esc(p.id)}"${p.id === c.plan_id ? ' selected' : ''}>${esc(p.name)} — PKR ${fmtN(p.price_pkr)} / ${p.duration_days} days</option>`).join('')}</select><button class="btn" type="submit">Change Plan</button></form>
      <h3 class="mt">Enabled Modules</h3>
      <form onsubmit="saSaveModules(event,'${esc(c.id)}')"><div class="checks">${ALL_MODULE_IDS.map(m => `<label class="${(c.enabled_modules || []).includes(m) ? 'on' : ''}"><input type="checkbox" name="modules" value="${m}"${(c.enabled_modules || []).includes(m) ? ' checked' : ''}> ${MODULES[m].icon} ${esc(MODULES[m].label)}</label>`).join('')}</div>
      <button class="btn mt" type="submit">Save Modules</button></form>
    </div>`;
  } else if (tab === 'invoice') {
    const inv = (await api(`/api/super-admin/companies/${id}/invoice-settings`)).invoice_settings || {};
    body.innerHTML = `<div class="panel"><h2>Invoice Settings</h2>
      <form onsubmit="saSaveInvoice(event,'${esc(c.id)}')">
        <div class="form-grid">
          <div class="form-row"><label>Template</label><select name="template">${['standard', 'pos', 'pharmacy', 'distributor', 'hospital', 'vehicle', 'service', 'restaurant'].map(t2 => `<option${(inv.template || 'standard') === t2 ? ' selected' : ''}>${t2}</option>`).join('')}</select></div>
          <div class="form-row"><label>Header Text</label><input name="header_text" value="${esc(inv.header_text || '')}"></div>
          <div class="form-row"><label>Footer Text</label><input name="footer_text" value="${esc(inv.footer_text || 'Thank you for your business.') }"></div>
          <div class="form-row"><label>Logo URL</label><input name="logo_url" value="${esc(inv.logo_url || '')}"></div>
          <div class="form-row"><label>Show Tax Lines</label><select name="show_tax_lines"><option value="true"${inv.show_tax_lines !== false ? ' selected' : ''}>Yes</option><option value="false"${inv.show_tax_lines === false ? ' selected' : ''}>No</option></select></div>
          <div class="form-row"><label>Show NTN</label><select name="show_ntn"><option value="true"${inv.show_ntn !== false ? ' selected' : ''}>Yes</option><option value="false"${inv.show_ntn === false ? ' selected' : ''}>No</option></select></div>
          <div class="form-row"><label>Show Logo</label><select name="show_logo"><option value="true"${inv.show_logo ? ' selected' : ''}>Yes</option><option value="false"${!inv.show_logo ? ' selected' : ''}>No</option></select></div>
          <div class="form-row"><label>Default Print Format</label><select name="default_print_format"><option value="a4"${(inv.default_print_format || 'a4') === 'a4' ? ' selected' : ''}>A4 — full-page invoice</option><option value="thermal"${inv.default_print_format === 'thermal' ? ' selected' : ''}>Thermal — 80mm receipt</option></select></div>
          <p class="muted small">The default applies when printing an invoice. The cashier can still pick A4 or Thermal for each print.</p>
        </div>
        <button class="btn" type="submit">Save Invoice Settings</button>
      </form></div>`;
  } else if (tab === 'settings') {
    const s = await api(`/api/super-admin/companies/${id}/settings`);
    const st = s.settings || {}, comp = s.company || {};
    const f = (k, lbl, type = 'text') => `<div class="form-row"><label>${lbl}</label><input type="${type}" name="${k}" value="${esc(comp[k] ?? st[k] ?? '')}"></div>`;
    body.innerHTML = `<div class="panel"><h2>Company Settings</h2>
      <form onsubmit="saSaveSettings(event,'${esc(c.id)}')"><div class="form-grid">
        ${f('currency', 'Currency')}${f('sales_tax_rate', 'Sales Tax %', 'number')}${f('withholding_tax_rate', 'Withholding Tax %', 'number')}
        ${f('financial_year_start', 'Financial Year Start (MM-DD)')}${f('invoice_prefix', 'Invoice Prefix')}${f('logo', 'Logo URL')}
        ${f('phone', 'Phone')}${f('address', 'Address')}${f('city', 'City')}${f('province', 'Province')}${f('ntn', 'NTN')}${f('strn', 'STRN')}
      </div><button class="btn" type="submit">Save Company Settings</button></form></div>`;
  } else if (tab === 'reports') {
    const rs = c.report_settings || {};
    const enabled = rs.enabled_reports || ALL_REPORT_IDS;
    body.innerHTML = `<div class="panel"><h2>Report Settings</h2>
      <form onsubmit="saSaveReports(event,'${esc(c.id)}')">
        <div class="checks">${REPORTS.map(([rid, n]) => `<label class="${enabled.includes(rid) ? 'on' : ''}"><input type="checkbox" name="enabled_reports" value="${rid}"${enabled.includes(rid) ? ' checked' : ''}> ${esc(n)}</label>`).join('')}</div>
        <div class="form-row mt" style="max-width:260px"><label>Default Range</label><select name="default_range">${RANGES.map(([rid, n]) => `<option value="${rid}"${(rs.default_range || 'month') === rid ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
        <button class="btn" type="submit">Save Report Settings</button>
      </form>
      <p class="muted small mt">Disabled reports return 403 for that company's users.</p></div>`;
  } else if (tab === 'roles') {
    const s = await api(`/api/super-admin/companies/${id}/settings`);
    let cur = {};
    try { cur = JSON.parse(s.settings?.role_permissions || '{}'); } catch (e) {}
    const DEFAULT_PERMS = { manager: ['dashboard', 'customers', 'products', 'inventory', 'sales', 'pos', 'purchases', 'suppliers', 'employees', 'accounting', 'reports', 'branches'], accountant: ['dashboard', 'customers', 'suppliers', 'sales', 'purchases', 'accounting', 'reports'], salesman: ['dashboard', 'customers', 'products', 'sales', 'pos', 'reports'], cashier: ['dashboard', 'pos', 'sales', 'customers'], inventory_manager: ['dashboard', 'products', 'inventory', 'purchases', 'suppliers', 'reports'], hr_manager: ['dashboard', 'employees', 'reports'], employee: ['dashboard'], auditor: ['dashboard', 'reports', 'accounting'] };
    const roles = Object.keys(DEFAULT_PERMS);
    body.innerHTML = `<div class="panel"><h2>Role Permissions</h2><p class="muted small">Owner / Admin always have full access. Tick the modules each role may use.</p>
      <form onsubmit="saSaveRoles(event,'${esc(c.id)}')">
      ${roles.map(role => { const mods = cur[role] || DEFAULT_PERMS[role]; return `<h3 class="mt">${esc(role)}</h3><div class="checks">${ALL_MODULE_IDS.map(m => `<label class="${mods.includes(m) ? 'on' : ''}"><input type="checkbox" name="role_${role}" value="${m}"${mods.includes(m) ? ' checked' : ''}> ${MODULES[m].icon} ${esc(MODULES[m].label)}</label>`).join('')}</div>`; }).join('')}
      <button class="btn mt" type="submit">Save Role Permissions</button></form></div>`;
  } else if (tab === 'users') {
    const u = await api(`/api/super-admin/companies/${id}/users`);
    const br = await api(`/api/super-admin/companies/${id}/branches`);
    body.innerHTML = `<div class="panel"><h2>Users</h2>
      <div class="tbl-wrap"><table class="tbl"><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Branch</th><th>Status</th><th>Created</th><th></th></tr>
      ${(u.users || []).map(x => `<tr><td>${x.id}</td><td><b>${esc(x.name)}</b></td><td>${esc(x.email)}</td><td>${esc(x.role)}</td><td>${x.branch_id || ''}</td><td>${x.active ? '<span class="badge green">Active</span>' : '<span class="badge grey">Inactive</span>'}</td><td>${dt(x.created_at)}</td><td>${x.active ? `<button class="btn danger sm" onclick="saUserToggle('${esc(c.id)}',${x.id},'deactivate')">Deactivate</button>` : `<button class="btn sm" onclick="saUserToggle('${esc(c.id)}',${x.id},'activate')">Activate</button>`}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">No users.</td></tr>'}</table></div>
      <h3 class="mt">Create User</h3>
      <form onsubmit="saCreateUser(event,'${esc(c.id)}')"><div class="form-grid">
        <div class="form-row"><label>Name *</label><input name="name" required></div>
        <div class="form-row"><label>Email *</label><input type="email" name="email" required></div>
        <div class="form-row"><label>Password *</label><input type="password" name="password" required></div>
        <div class="form-row"><label>Role *</label><select name="role">${(state.meta?.roles || ['owner', 'admin', 'manager', 'accountant', 'salesman', 'cashier', 'inventory_manager', 'hr_manager', 'employee', 'auditor']).filter(r => r !== 'super_admin').map(r => `<option>${r}</option>`).join('')}</select></div>
        <div class="form-row"><label>Branch</label><select name="branch_id">${(br.branches || [{ id: 1, name: 'Main Branch' }]).map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div>
      </div><button class="btn" type="submit">Create User</button></form>
      <p class="muted small">Plan user limits apply — if the plan limit is reached, upgrade the plan first.</p></div>`;
  } else if (tab === 'branches') {
    const br = await api(`/api/super-admin/companies/${id}/branches`);
    body.innerHTML = `<div class="panel"><h2>Branches</h2>
      <div class="tbl-wrap"><table class="tbl"><tr><th>ID</th><th>Name</th><th>City</th><th>Address</th><th>Phone</th><th>Main</th></tr>
      ${(br.branches || []).map(b => `<tr><td>${b.id}</td><td><b>${esc(b.name)}</b></td><td>${esc(b.city || '')}</td><td>${esc(b.address || '')}</td><td>${esc(b.phone || '')}</td><td>${b.is_main ? '<span class="badge green">Main</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No branches.</td></tr>'}</table></div>
      <h3 class="mt">Add Branch</h3>
      <form onsubmit="saAddBranch(event,'${esc(c.id)}')"><div class="form-grid">
        <div class="form-row"><label>Name *</label><input name="name" required></div>
        <div class="form-row"><label>City</label><input name="city"></div>
        <div class="form-row"><label>Address</label><input name="address"></div>
        <div class="form-row"><label>Phone</label><input name="phone"></div>
      </div><button class="btn" type="submit">Add Branch</button></form></div>`;
  }
}
/* --- Super Admin company actions --- */
async function saRename(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); try { await api(`/api/super-admin/companies/${id}/name`, { method: 'PUT', body: JSON.stringify(b) }); toast('Business renamed', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Rename failed', 'err'); } }
async function saSuspend(id){ const reason = prompt('Suspension reason (shown to the company):', ''); if (reason === null) return; try { await api(`/api/super-admin/companies/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) }); toast('Company suspended — data kept', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Suspend failed', 'err'); } }
async function saActivate(id){ try { await api(`/api/super-admin/companies/${id}/activate`, { method: 'POST', body: JSON.stringify({}) }); toast('Company activated', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Activate failed', 'err'); } }
async function saExtend(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); try { const r = await api(`/api/super-admin/companies/${id}/extend`, { method: 'POST', body: JSON.stringify({ days: Number(b.days) }) }); toast('Extended — now expires ' + new Date(r.expires_at).toLocaleDateString('en-GB'), 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Extend failed', 'err'); } }
async function saChangePlan(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); try { await api(`/api/super-admin/companies/${id}/plan`, { method: 'PUT', body: JSON.stringify(b) }); toast('Plan changed', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Plan change failed', 'err'); } }
async function saSaveModules(ev, id){ ev.preventDefault(); const modules = [...ev.target.querySelectorAll('input[name="modules"]:checked')].map(x => x.value); try { await api(`/api/super-admin/companies/${id}/modules`, { method: 'PUT', body: JSON.stringify({ modules }) }); toast('Modules updated', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Save failed', 'err'); } }
async function saSaveInvoice(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); b.show_tax_lines = b.show_tax_lines === 'true'; b.show_ntn = b.show_ntn === 'true'; b.show_logo = b.show_logo === 'true'; try { await api(`/api/super-admin/companies/${id}/invoice-settings`, { method: 'PUT', body: JSON.stringify(b) }); toast('Invoice settings saved', 'ok'); } catch (e) { toast(e.error || 'Save failed', 'err'); } }
async function saSaveSettings(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); try { await api(`/api/super-admin/companies/${id}/settings`, { method: 'PUT', body: JSON.stringify(b) }); toast('Company settings saved', 'ok'); } catch (e) { toast(e.error || 'Save failed', 'err'); } }
async function saSaveReports(ev, id){ ev.preventDefault(); const enabled_reports = [...ev.target.querySelectorAll('input[name="enabled_reports"]:checked')].map(x => x.value); const default_range = formDataToObj(ev.target).default_range; try { await api(`/api/super-admin/companies/${id}/report-settings`, { method: 'PUT', body: JSON.stringify({ enabled_reports, default_range }) }); toast('Report settings saved', 'ok'); } catch (e) { toast(e.error || 'Save failed', 'err'); } }
async function saSaveRoles(ev, id){ ev.preventDefault(); const permissions = {}; ev.target.querySelectorAll('input[type="checkbox"]').forEach(cb => { const m = cb.name.match(/^role_(.+)$/); if (m && cb.checked) { (permissions[m[1]] = permissions[m[1]] || []).push(cb.value); } }); try { await api(`/api/super-admin/companies/${id}/role-permissions`, { method: 'PUT', body: JSON.stringify({ permissions }) }); toast('Role permissions saved', 'ok'); } catch (e) { toast(e.error || 'Save failed', 'err'); } }
async function saCreateUser(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); b.branch_id = Number(b.branch_id || 1); try { await api(`/api/super-admin/companies/${id}/users`, { method: 'POST', body: JSON.stringify(b) }); toast('User created', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Create user failed', 'err'); } }
async function saUserToggle(id, userId, action){ try { await api(`/api/super-admin/companies/${id}/users/${userId}/${action}`, { method: 'POST', body: JSON.stringify({}) }); toast('User ' + action + 'd', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Failed', 'err'); } }
async function saAddBranch(ev, id){ ev.preventDefault(); const b = formDataToObj(ev.target); try { await api(`/api/super-admin/companies/${id}/branches`, { method: 'POST', body: JSON.stringify(b) }); toast('Branch added', 'ok'); renderSuperPage('sa-company'); } catch (e) { toast(e.error || 'Add branch failed', 'err'); } }

/* ---------- Super Admin: Plans ---------- */
async function saPlans(el){
  const r = await api('/api/super-admin/plans');
  state.plans = r.plans || [];
  el.innerHTML = `${pageHead('Subscription Plans', (state.plans.length) + ' plans')}
  <div class="panel"><h2>All Plans</h2>
    <div class="tbl-wrap"><table class="tbl"><tr><th>ID</th><th>Name</th><th class="num">Price (PKR)</th><th>Duration</th><th>Max Users</th><th>Max Branches</th><th>Modules</th><th>Active</th><th></th></tr>
    ${state.plans.map(p => `<tr><td class="mono">${esc(p.id)}</td><td><b>${esc(p.name)}</b></td><td class="num">${fmtN(p.price_pkr)}</td><td>${p.duration_days} days</td><td>${p.max_users || '∞'}</td><td>${p.max_branches || '∞'}</td><td>${esc(p.modules)}</td><td>${p.active ? '<span class="badge green">Active</span>' : '<span class="badge grey">Inactive</span>'}</td><td><button class="btn ghost sm" onclick="saPlanForm('${esc(p.id)}')">Edit</button></td></tr>`).join('')}</table></div>
    <h3 class="mt">Create / Edit Plan</h3>
    <p class="muted small">Saving with an existing Plan ID updates that plan (same ID = edit).</p>
    <form onsubmit="saSavePlan(event)" id="plan-form"><div class="form-grid">
      <div class="form-row"><label>Plan ID * (e.g. starter)</label><input name="id" id="plan-id" required></div>
      <div class="form-row"><label>Name *</label><input name="name" id="plan-name" required></div>
      <div class="form-row"><label>Price (PKR)</label><input type="number" name="price_pkr" id="plan-price" value="0"></div>
      <div class="form-row"><label>Duration (days)</label><input type="number" name="duration_days" id="plan-duration" value="30"></div>
      <div class="form-row"><label>Max Users (0 = unlimited)</label><input type="number" name="max_users" id="plan-users" value="3"></div>
      <div class="form-row"><label>Max Branches (0 = unlimited)</label><input type="number" name="max_branches" id="plan-branches" value="1"></div>
      <div class="form-row"><label>Modules</label><select name="modules" id="plan-modules"><option value="core">core</option><option value="core+industry">core+industry</option><option value="all">all</option></select></div>
      <div class="form-row"><label>Active</label><select name="active" id="plan-active"><option value="1">Yes</option><option value="0">No</option></select></div>
    </div><button class="btn" type="submit">Save Plan</button></form>
  </div>`;
}
function saPlanForm(id){
  const p = (state.plans || []).find(x => x.id === id); if (!p) return;
  $('#plan-id').value = p.id; $('#plan-name').value = p.name; $('#plan-price').value = p.price_pkr;
  $('#plan-duration').value = p.duration_days; $('#plan-users').value = p.max_users; $('#plan-branches').value = p.max_branches;
  $('#plan-modules').value = p.modules; $('#plan-active').value = p.active ? '1' : '0';
  document.getElementById('plan-form').scrollIntoView({ behavior: 'smooth' });
}
async function saSavePlan(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  b.price_pkr = Number(b.price_pkr || 0); b.duration_days = Number(b.duration_days || 30);
  b.max_users = Number(b.max_users || 0); b.max_branches = Number(b.max_branches || 0);
  b.active = Number(b.active);
  try { await api('/api/super-admin/plans', { method: 'POST', body: JSON.stringify(b) }); toast('Plan saved', 'ok'); renderSuperPage('sa-plans'); }
  catch (e) { toast(e.error || 'Save plan failed', 'err'); }
}

/* ---------- Super Admin: Licenses ---------- */
async function saLicenses(el){
  const [companies, plans, lics] = await Promise.all([
    api('/api/super-admin/companies'),
    api('/api/super-admin/plans'),
    api('/api/super-admin/licenses'),
  ]);
  state.plans = plans.plans || [];
  state._licData = { companies: companies.companies || [], licenses: lics.licenses || [] };
  el.innerHTML = `${pageHead('License Keys', (state._licData.licenses.length) + ' keys issued')}
  <div class="panel"><h2>Generate License Key</h2>
    <form onsubmit="saGenerateLicense(event)">
      <div class="form-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">
        <div class="form-row"><label>Company *</label><select name="company_id" required>${state._licData.companies.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.id)})</option>`).join('')}</select></div>
        <div class="form-row"><label>Plan *</label><select name="plan_id" required>${state.plans.map(p => `<option value="${esc(p.id)}">${esc(p.name)} — PKR ${fmtN(p.price_pkr)}</option>`).join('')}</select></div>
        <div class="form-row"><label>Duration *</label><input type="number" name="duration_days" id="lic-days" value="90" min="1" max="3650" required></div>
      </div>
      <div class="flex mb">
        <button type="button" class="btn ghost sm" onclick="setLicDays(90)">3 Months (90d)</button>
        <button type="button" class="btn ghost sm" onclick="setLicDays(180)">6 Months (180d)</button>
        <button type="button" class="btn ghost sm" onclick="setLicDays(365)">1 Year (365d)</button>
        <button type="button" class="btn ghost sm" onclick="setLicLifetime()">♾️ Lifetime (never expires)</button>
        <span class="muted small" id="lic-duration-note">or type custom days above</span>
      </div>
      <button class="btn navy" type="submit">Generate Key</button>
    </form>
    <div id="lic-result">${state._lastKey ? `<div class="success mt"><b>✅ Last generated key</b> — copy it and send it to the company.</div><div class="big-key" id="new-key">${esc(state._lastKey)}</div><div class="flex" style="justify-content:center"><button class="btn" onclick="copyKey()">📋 Copy Key</button></div>` : ''}</div>
    <p class="muted small mt">A generated key must be activated by the company within 90 days. The key is bound to one company and one plan.</p>
  </div>
  <div class="panel"><h2>All License Keys</h2>
    <div class="tbl-wrap"><table class="tbl"><tr><th>Key</th><th>Company</th><th>Plan</th><th>Duration</th><th>Status</th><th>Issued</th><th>Valid Until</th><th>Activated</th><th>Expires</th><th></th></tr>
    ${state._licData.licenses.map(l => `<tr><td class="mono">${esc(l.license_key)}</td><td>${esc(l.company_name || l.company_id)}</td><td>${esc(l.plan_id)}</td><td>${l.duration_days == null ? '♾️ Lifetime' : l.duration_days + 'd'}</td><td>${licStatusBadge(l.computed_status)}</td><td>${dt(l.issued_at)}</td><td>${l.valid_until ? esc(new Date(l.valid_until).toLocaleDateString('en-GB')) : '—'}</td><td>${l.activated_at ? esc(new Date(l.activated_at).toLocaleDateString('en-GB')) : '—'}</td><td>${l.expires_at ? esc(new Date(l.expires_at).toLocaleDateString('en-GB')) : (l.duration_days == null && l.computed_status === 'used' ? '♾️ Lifetime' : '—')}</td><td>${l.computed_status !== 'revoked' ? `<button class="btn danger sm" onclick="saRevokeLicense(${l.id})">Revoke</button>` : `<span class="muted small">${esc(l.revoked_reason || '')}</span>`}</td></tr>`).join('') || '<tr><td colspan="10" class="muted">No license keys yet.</td></tr>'}</table></div>
  </div>`;
}
function licStatusBadge(s){
  const map = { generated: 'blue', used: 'green', expired: 'red', revoked: 'red' };
  return `<span class="badge ${map[s] || 'grey'}">${esc(s)}</span>`;
}
function setLicDays(d){ const el = $('#lic-days'); if (el) { el.value = d; el.disabled = false; el.required = true; } state._licLifetime = false; const n = $('#lic-duration-note'); if (n) n.textContent = 'or type custom days above'; }
function setLicLifetime(){ const el = $('#lic-days'); if (el) { el.value = ''; el.disabled = true; el.required = false; } state._licLifetime = true; const n = $('#lic-duration-note'); if (n) n.textContent = '♾️ Lifetime selected — the key never expires after activation (must still be activated within 90 days).'; }
async function saGenerateLicense(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  b.duration_days = state._licLifetime ? 'lifetime' : Number(b.duration_days);
  try {
    const data = await api('/api/super-admin/licenses/generate', { method: 'POST', body: JSON.stringify(b) });
    state._lastKey = data.license.license_key;
    state._licLifetime = false;
    toast(data.license.is_lifetime ? 'Lifetime license key generated — never expires' : 'License key generated', 'ok');
    renderSuperPage('sa-licenses');
  } catch (e) { toast(e.error || 'Generate failed', 'err'); }
}
function copyKey(){ const k = $('#new-key'); if (k && navigator.clipboard) navigator.clipboard.writeText(k.textContent.trim()).then(() => toast('Key copied', 'ok')); }
async function saRevokeLicense(id){
  const reason = prompt('Revoke reason:', '');
  if (reason === null) return;
  try { await api(`/api/super-admin/licenses/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) }); toast('License revoked', 'ok'); renderSuperPage('sa-licenses'); }
  catch (e) { toast(e.error || 'Revoke failed', 'err'); }
}

/* ---------- Super Admin: Audit + Settings ---------- */
async function saAudit(el){
  const r = await api('/api/super-admin/audit');
  el.innerHTML = `${pageHead('Audit Log', 'Latest 300 platform events')}
  <div class="panel"><div class="tbl-wrap"><table class="tbl"><tr><th>ID</th><th>When</th><th>Actor</th><th>Role</th><th>Action</th><th>Target</th><th>Details</th></tr>
  ${(r.audit || []).map(a => `<tr><td>${a.id}</td><td>${dt(a.created_at)}</td><td>${esc(a.actor || '')}</td><td>${esc(a.actor_role || '')}</td><td class="mono">${esc(a.action)}</td><td>${esc(a.target || '')}</td><td class="small">${esc(a.details || '')}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">No audit events yet.</td></tr>'}</table></div></div>`;
}
async function saSettings(el){
  el.innerHTML = `${pageHead('Super Admin Settings', 'Platform credentials')}
  <div class="panel" style="max-width:560px"><h2>Change Admin Credentials</h2>
    <p class="muted small">Change the Super Admin username and/or password. This affects the next login — use the new credentials next time you sign in.</p>
    <form onsubmit="saChangeCreds(event)">
      <div class="form-row"><label>Current Password *</label><input type="password" name="current_password" required></div>
      <div class="form-row"><label>New Username (leave blank to keep current)</label><input name="new_username" autocomplete="off"></div>
      <div class="form-row"><label>New Password (leave blank to keep current, min 4 chars)</label><input type="password" name="new_password" minlength="4"></div>
      <button class="btn" type="submit">Update Credentials</button>
    </form>
    <div id="sa-cred-msg"></div>
  </div>`;
}
async function saChangeCreds(ev){
  ev.preventDefault();
  const b = formDataToObj(ev.target);
  if (!b.new_username) delete b.new_username;
  if (!b.new_password) delete b.new_password;
  try {
    await api('/api/super-admin/change-credentials', { method: 'POST', body: JSON.stringify(b) });
    $('#sa-cred-msg').innerHTML = '<div class="success mt"><b>✅ Credentials updated.</b> Use the new username/password the next time you log in.</div>';
    ev.target.reset();
  } catch (e) { $('#sa-cred-msg').innerHTML = `<div class="error mt">${esc(e.error || 'Update failed')}</div>`; }
}

/* ---------- Boot ---------- */
async function boot(){
  await loadPublic();
  if (state.token && state.role === 'company') {
    try { state.me = await api('/api/me'); if (state.me.settings?.language) { state.lang = state.me.settings.language; localStorage.setItem('pkcrm_lang', state.lang); } state.view = 'dashboard'; renderClientShell(); return; }
    catch (e) { if (e.code === 'license_expired') return; /* fall through to login */ state.token = null; state.role = null; localStorage.removeItem('pkcrm_token'); localStorage.removeItem('pkcrm_role'); }
  } else if (state.token && state.role === 'super') {
    try { await api('/api/super-admin/stats'); state.view = 'sa-dashboard'; renderSuperShell(); return; }
    catch (e) { state.token = null; state.role = null; localStorage.removeItem('pkcrm_token'); localStorage.removeItem('pkcrm_role'); }
  }
  renderLogin();
}
document.addEventListener('DOMContentLoaded', boot);
