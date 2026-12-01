// Pakistan CRM & ERP — Database layer (node:sqlite, zero native deps)
// Master DB: companies, plans, licenses, super admins, global audit log.
// Tenant DB: one SQLite file per company — data/pakistan-crm/tenants/<companyId>.db
// Tenant isolation is structural: a user can only ever open their own company's file.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const { PLANS } = require('./config');

const DATA_DIR = process.env.PAKCRM_DATA_DIR || path.join(__dirname, '..', 'data');
const TENANTS_DIR = path.join(DATA_DIR, 'tenants');
fs.mkdirSync(TENANTS_DIR, { recursive: true });

const MASTER_PATH = path.join(DATA_DIR, 'master.db');
const master = new DatabaseSync(MASTER_PATH);
master.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

function initMaster() {
  master.exec(`
    CREATE TABLE IF NOT EXISTS super_admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, price_pkr INTEGER NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30, max_users INTEGER NOT NULL DEFAULT 3,
      max_branches INTEGER NOT NULL DEFAULT 1, modules TEXT NOT NULL DEFAULT 'core',
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, business_type TEXT NOT NULL,
      owner_name TEXT, email TEXT, phone TEXT, address TEXT, city TEXT, province TEXT,
      ntn TEXT, strn TEXT, plan_id TEXT NOT NULL DEFAULT 'trial',
      license_key TEXT UNIQUE, license_status TEXT NOT NULL DEFAULT 'trial',
      license_expires_at TEXT, enabled_modules TEXT,
      invoice_settings TEXT DEFAULT '{}',
      report_settings TEXT DEFAULT '{}',
      suspended_at TEXT, suspended_reason TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS licenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL,
      license_key TEXT UNIQUE NOT NULL, plan_id TEXT NOT NULL,
      duration_days INTEGER,
      status TEXT NOT NULL DEFAULT 'generated',
      issued_at TEXT DEFAULT (datetime('now')),
      valid_until TEXT, activated_at TEXT, expires_at TEXT,
      revoked_at TEXT, revoked_reason TEXT
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT, actor_role TEXT,
      action TEXT NOT NULL, target TEXT, details TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
  // Seed plans
  const ins = master.prepare('INSERT OR IGNORE INTO plans (id,name,price_pkr,duration_days,max_users,max_branches,modules) VALUES (?,?,?,?,?,?,?)');
  for (const p of PLANS) ins.run(p.id, p.name, p.price_pkr, p.duration_days, p.max_users, p.max_branches, p.modules);
  // Migration (v1.0.1): licenses.duration_days must be nullable — a Lifetime
  // license stores NULL here (and NULL expires_at). Older installs created the
  // column NOT NULL, so rebuild the table in place (data preserved).
  const durCol = master.prepare('PRAGMA table_info(licenses)').all().find((c) => c.name === 'duration_days');
  if (durCol && durCol.notnull === 1) {
    master.exec(`
      ALTER TABLE licenses RENAME TO licenses_old;
      CREATE TABLE licenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL,
        license_key TEXT UNIQUE NOT NULL, plan_id TEXT NOT NULL,
        duration_days INTEGER,
        status TEXT NOT NULL DEFAULT 'generated',
        issued_at TEXT DEFAULT (datetime('now')),
        valid_until TEXT, activated_at TEXT, expires_at TEXT,
        revoked_at TEXT, revoked_reason TEXT
      );
      INSERT INTO licenses (id, company_id, license_key, plan_id, duration_days, status, issued_at, valid_until, activated_at, expires_at, revoked_at, revoked_reason)
        SELECT id, company_id, license_key, plan_id, duration_days, status, issued_at, valid_until, activated_at, expires_at, revoked_at, revoked_reason FROM licenses_old;
      DROP TABLE licenses_old;
    `);
  }
  // Seed default Super Admin: username "admin", password "admin".
  // Changeable from inside the app: Super Admin console → Settings → Change Admin Credentials.
  const exists = master.prepare('SELECT id FROM super_admins WHERE username=?').get('admin');
  if (!exists) {
    const hash = bcrypt.hashSync('admin', 10);
    master.prepare('INSERT INTO super_admins (username,name,email,password_hash) VALUES (?,?,?,?)')
      .run('admin', 'Super Admin', 'admin@pakcrm.pk', hash);
  }
}

function genCompanyId() {
  const n = master.prepare('SELECT COUNT(*) c FROM companies').get().c + 1;
  return 'PKC-' + String(n).padStart(4, '0');
}

function genLicenseKey() {
  // Readable format: XXXX-XXXX-XXXX-XXXX (4 groups of 4, unambiguous chars)
  const seg = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  return seg() + '-' + seg() + '-' + seg() + '-' + seg();
}

// ---------- Tenant DB ----------
const tenantCache = new Map();
const TENANT_SCHEMA = `
  CREATE TABLE IF NOT EXISTS branches (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, address TEXT, city TEXT, phone TEXT, is_main INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'employee', branch_id INTEGER, active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, email TEXT, address TEXT, city TEXT, province TEXT, ntn TEXT, balance REAL DEFAULT 0, loyalty_points INTEGER DEFAULT 0, extra TEXT DEFAULT '{}', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS suppliers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, email TEXT, address TEXT, city TEXT, province TEXT, ntn TEXT, balance REAL DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sku TEXT, barcode TEXT, category TEXT, cost REAL DEFAULT 0, price REAL DEFAULT 0, stock REAL DEFAULT 0, low_stock REAL DEFAULT 5, batch_no TEXT, expiry_date TEXT, extra TEXT DEFAULT '{}', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS sales (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_no TEXT UNIQUE NOT NULL, customer_id INTEGER, branch_id INTEGER, user_id INTEGER, date TEXT NOT NULL, subtotal REAL DEFAULT 0, discount REAL DEFAULT 0, tax REAL DEFAULT 0, total REAL DEFAULT 0, paid REAL DEFAULT 0, payment_method TEXT, status TEXT DEFAULT 'paid', extra TEXT DEFAULT '{}', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS sale_items (id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER NOT NULL, product_id INTEGER, product_name TEXT, qty REAL DEFAULT 1, price REAL DEFAULT 0, discount REAL DEFAULT 0, total REAL DEFAULT 0, batch_no TEXT, expiry_date TEXT);
  CREATE TABLE IF NOT EXISTS purchases (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_no TEXT, supplier_id INTEGER, branch_id INTEGER, user_id INTEGER, date TEXT NOT NULL, subtotal REAL DEFAULT 0, discount REAL DEFAULT 0, tax REAL DEFAULT 0, total REAL DEFAULT 0, paid REAL DEFAULT 0, payment_method TEXT, status TEXT DEFAULT 'paid', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS purchase_items (id INTEGER PRIMARY KEY AUTOINCREMENT, purchase_id INTEGER NOT NULL, product_id INTEGER, product_name TEXT, qty REAL DEFAULT 1, cost REAL DEFAULT 0, total REAL DEFAULT 0, batch_no TEXT, expiry_date TEXT);
  CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, party_type TEXT NOT NULL, party_id INTEGER, amount REAL NOT NULL, method TEXT, direction TEXT NOT NULL, ref TEXT, date TEXT NOT NULL, user_id INTEGER, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS employees (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT, phone TEXT, email TEXT, salary REAL DEFAULT 0, joining_date TEXT, branch_id INTEGER, active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT, amount REAL NOT NULL, date TEXT NOT NULL, branch_id INTEGER, user_id INTEGER, note TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT, action TEXT NOT NULL, target TEXT, details TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS prescriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_name TEXT NOT NULL, doctor_name TEXT, medicines TEXT, date TEXT NOT NULL, sale_id INTEGER, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS vehicles (id INTEGER PRIMARY KEY AUTOINCREMENT, make TEXT, model TEXT, year INTEGER, chassis_no TEXT, engine_no TEXT, color TEXT, registration_no TEXT, price REAL DEFAULT 0, status TEXT DEFAULT 'in_stock', customer_id INTEGER, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS service_records (id INTEGER PRIMARY KEY AUTOINCREMENT, vehicle_id INTEGER, customer_id INTEGER, service_type TEXT, description TEXT, cost REAL DEFAULT 0, date TEXT NOT NULL, status TEXT DEFAULT 'completed', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS patients (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age INTEGER, gender TEXT, blood_group TEXT, phone TEXT, address TEXT, history TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS appointments (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER, doctor_name TEXT NOT NULL, date TEXT NOT NULL, time TEXT, reason TEXT, status TEXT DEFAULT 'scheduled', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS lab_tests (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER, test_name TEXT NOT NULL, result TEXT, date TEXT NOT NULL, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS properties (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, type TEXT, location TEXT, area TEXT, price REAL DEFAULT 0, status TEXT DEFAULT 'available', owner_name TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, duration TEXT, fee REAL DEFAULT 0, teacher TEXT, students INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, customer_name TEXT NOT NULL, service TEXT, destination TEXT, travel_date TEXT, amount REAL DEFAULT 0, status TEXT DEFAULT 'confirmed', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS shipments (id INTEGER PRIMARY KEY AUTOINCREMENT, tracking_no TEXT, sender TEXT, receiver TEXT, origin TEXT, destination TEXT, weight REAL, amount REAL DEFAULT 0, status TEXT DEFAULT 'booked', created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS projects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, client TEXT, location TEXT, budget REAL DEFAULT 0, spent REAL DEFAULT 0, status TEXT DEFAULT 'ongoing', start_date TEXT, end_date TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS service_jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, customer_name TEXT NOT NULL, service_type TEXT, description TEXT, amount REAL DEFAULT 0, status TEXT DEFAULT 'open', date TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS work_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, product_name TEXT NOT NULL, qty REAL DEFAULT 1, status TEXT DEFAULT 'pending', start_date TEXT, end_date TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS restaurant_tables (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, seats INTEGER DEFAULT 4, status TEXT DEFAULT 'free', created_at TEXT DEFAULT (datetime('now')));
`;

function getTenantDb(companyId) {
  if (tenantCache.has(companyId)) return tenantCache.get(companyId);
  const file = path.join(TENANTS_DIR, companyId + '.db');
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(TENANT_SCHEMA);
  tenantCache.set(companyId, db);
  return db;
}

function createTenant(companyId, company, owner) {
  const db = getTenantDb(companyId);
  // Default settings
  const set = db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)');
  set.run('company_name', company.name);
  set.run('business_type', company.business_type);
  set.run('currency', 'PKR');
  set.run('language', 'en');
  set.run('sales_tax_rate', '0');
  set.run('withholding_tax_rate', '0');
  set.run('financial_year_start', '07-01');
  set.run('invoice_prefix', 'INV');
  set.run('logo', '');
  set.run('phone', company.phone || '');
  set.run('address', company.address || '');
  set.run('city', company.city || '');
  set.run('province', company.province || '');
  set.run('ntn', company.ntn || '');
  set.run('strn', company.strn || '');
  set.run('demo_data', '0');
  // Main branch + owner user
  db.prepare('INSERT INTO branches (name,city,is_main) VALUES (?,?,1)').run('Main Branch', company.city || '');
  const hash = bcrypt.hashSync(owner.password, 10);
  db.prepare('INSERT INTO users (name,email,password_hash,role,branch_id) VALUES (?,?,?,?,1)')
    .run(owner.name, owner.email, hash, 'owner');
  return db;
}

function auditMaster(actor, actorRole, action, target, details) {
  master.prepare('INSERT INTO audit_log (actor,actor_role,action,target,details) VALUES (?,?,?,?,?)')
    .run(actor || '', actorRole || '', action, target || '', details || '');
}

module.exports = { master, initMaster, genCompanyId, genLicenseKey, getTenantDb, createTenant, auditMaster, DATA_DIR, TENANTS_DIR };
