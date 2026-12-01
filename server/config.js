// Pakistan CRM & ERP — Business Types, Modules, Roles, Plans
// Copyright © 2026 Pakistan CRM & ERP. All rights reserved.
// This is the single source of truth for which modules each business type gets.
// Super Admin can override enabled modules per company (stored in master DB).

const MODULES = {
  dashboard:   { id: 'dashboard',   label: 'Dashboard',        icon: '📊' },
  customers:   { id: 'customers',   label: 'Customers',        icon: '👥' },
  products:    { id: 'products',    label: 'Products',         icon: '📦' },
  inventory:   { id: 'inventory',   label: 'Inventory',        icon: '🏬' },
  sales:       { id: 'sales',       label: 'Sales',            icon: '🧾' },
  pos:         { id: 'pos',         label: 'POS / Billing',    icon: '🛒' },
  purchases:   { id: 'purchases',   label: 'Purchases',        icon: '📥' },
  suppliers:   { id: 'suppliers',   label: 'Suppliers',        icon: '🏭' },
  employees:   { id: 'employees',   label: 'Employees',        icon: '🧑‍💼' },
  accounting:  { id: 'accounting',  label: 'Accounting',       icon: '💰' },
  reports:     { id: 'reports',     label: 'Reports',          icon: '📈' },
  branches:    { id: 'branches',    label: 'Branches',         icon: '🏢' },
  users:       { id: 'users',       label: 'Users & Roles',    icon: '🔐' },
  settings:    { id: 'settings',    label: 'Settings',         icon: '⚙️' },
  // Industry-specific modules
  pharmacy:    { id: 'pharmacy',    label: 'Pharmacy',         icon: '💊' },
  distributor: { id: 'distributor', label: 'Distributor',      icon: '🚚' },
  vehicles:    { id: 'vehicles',    label: 'Vehicles',         icon: '🚗' },
  workshop:    { id: 'workshop',    label: 'Workshop',         icon: '🔧' },
  patients:    { id: 'patients',    label: 'Patients',         icon: '🧑‍⚕️' },
  appointments:{ id: 'appointments',label: 'Appointments',     icon: '📅' },
  laboratory:  { id: 'laboratory',  label: 'Laboratory',       icon: '🔬' },
  restaurant:  { id: 'restaurant',  label: 'Restaurant',       icon: '🍽️' },
  properties:  { id: 'properties',  label: 'Properties',       icon: '🏠' },
  courses:     { id: 'courses',     label: 'Courses',          icon: '🎓' },
  bookings:    { id: 'bookings',    label: 'Bookings',         icon: '✈️' },
  shipments:   { id: 'shipments',   label: 'Shipments',        icon: '📦' },
  projects:    { id: 'projects',    label: 'Projects',         icon: '🏗️' },
  service_jobs:{ id: 'service_jobs',label: 'Service Jobs',     icon: '🛠️' },
  work_orders: { id: 'work_orders', label: 'Work Orders',      icon: '🏭' },
  loyalty:     { id: 'loyalty',     label: 'Loyalty',          icon: '⭐' },
};

const CORE_MODULES = ['dashboard','customers','products','inventory','sales','pos','purchases','suppliers','employees','accounting','reports','branches','users','settings'];

// 25 business types. `modules` = default enabled modules for the type.
// `invoice` = invoice format. `extra` = type-specific product/sale fields.
const BUSINESS_TYPES = [
  { id: 'pharmacy',     name: 'Medical Store / Pharmacy',      icon: '💊', modules: [...CORE_MODULES, 'pharmacy'],            invoice: 'pharmacy',    extra: { product: ['batch_no','expiry_date','manufacturer','generic_name'], sale: ['prescription_no'] } },
  { id: 'distributor',  name: 'Medicine Distributor / Wholesale', icon: '🚚', modules: [...CORE_MODULES, 'distributor'],       invoice: 'distributor', extra: { product: ['batch_no','expiry_date'], sale: ['salesman','trade_discount'] } },
  { id: 'hospital',     name: 'Hospital / Clinic / Laboratory', icon: '🏥', modules: [...CORE_MODULES, 'patients','appointments','laboratory'], invoice: 'hospital', extra: { customer: ['age','gender','blood_group'], sale: ['doctor','patient_id'] } },
  { id: 'dealership',   name: 'Automobile Dealership',         icon: '🚗', modules: [...CORE_MODULES, 'vehicles','workshop'],  invoice: 'vehicle',     extra: { product: ['chassis_no','engine_no','model_year','color'], sale: ['vehicle_id','registration_no'] } },
  { id: 'workshop',     name: 'Automobile Workshop',           icon: '🔧', modules: [...CORE_MODULES, 'vehicles','workshop'],  invoice: 'service',     extra: { product: ['part_no'], sale: ['vehicle_id','service_type'] } },
  { id: 'supermarket',  name: 'Supermarket / Grocery Store',   icon: '🛒', modules: [...CORE_MODULES, 'loyalty'],              invoice: 'pos',         extra: { product: ['barcode'], customer: ['loyalty_points'] } },
  { id: 'general',      name: 'General Store',                 icon: '🏪', modules: [...CORE_MODULES],                        invoice: 'pos',         extra: {} },
  { id: 'wholesale',    name: 'Wholesale Business',            icon: '📦', modules: [...CORE_MODULES, 'distributor'],       invoice: 'distributor', extra: { sale: ['trade_discount'] } },
  { id: 'retail',       name: 'Retail Business',               icon: '🛍️', modules: [...CORE_MODULES, 'loyalty'],              invoice: 'pos',         extra: { product: ['barcode'] } },
  { id: 'restaurant',   name: 'Restaurant / Hotel',            icon: '🍽️', modules: [...CORE_MODULES, 'restaurant'],           invoice: 'restaurant',  extra: { sale: ['table_no','order_type'] } },
  { id: 'garments',     name: 'Garments / Clothing',           icon: '👗', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: { product: ['size','color'] } },
  { id: 'electronics',  name: 'Electronics Store',             icon: '📺', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: { product: ['warranty_months','serial_no'] } },
  { id: 'mobile',       name: 'Mobile Shop',                   icon: '📱', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: { product: ['imei','warranty_months'] } },
  { id: 'cosmetics',    name: 'Cosmetics Business',            icon: '💄', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: { product: ['expiry_date'] } },
  { id: 'hardware',     name: 'Hardware / Sanitary Store',     icon: '🔨', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: {} },
  { id: 'construction', name: 'Construction Business',         icon: '🏗️', modules: [...CORE_MODULES, 'projects'],             invoice: 'standard',    extra: {} },
  { id: 'realestate',   name: 'Real Estate',                   icon: '🏠', modules: [...CORE_MODULES, 'properties'],           invoice: 'standard',    extra: {} },
  { id: 'ecommerce',    name: 'E-commerce Business',           icon: '🌐', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: { sale: ['order_channel','courier'] } },
  { id: 'manufacturing',name: 'Manufacturing / Factory',       icon: '🏭', modules: [...CORE_MODULES, 'work_orders'],          invoice: 'standard',    extra: {} },
  { id: 'waterplant',   name: 'Water Plant / Bottle Distribution', icon: '💧', modules: [...CORE_MODULES],                    invoice: 'standard',    extra: { sale: ['delivery_route'] } },
  { id: 'education',    name: 'Educational Institute',         icon: '🎓', modules: [...CORE_MODULES, 'courses'],              invoice: 'standard',    extra: { customer: ['class','roll_no'], sale: ['course_id'] } },
  { id: 'travel',       name: 'Travel Agency',                 icon: '✈️', modules: [...CORE_MODULES, 'bookings'],             invoice: 'standard',    extra: {} },
  { id: 'transport',    name: 'Transport / Logistics',         icon: '🚛', modules: [...CORE_MODULES, 'shipments'],            invoice: 'standard',    extra: {} },
  { id: 'service',      name: 'Service Provider',              icon: '🛠️', modules: [...CORE_MODULES, 'service_jobs'],         invoice: 'service',     extra: { sale: ['service_type'] } },
  { id: 'other',        name: 'Other / Custom Business',       icon: '🏢', modules: [...CORE_MODULES],                        invoice: 'standard',    extra: {} },
];

const ROLES = ['super_admin','admin','owner','manager','accountant','salesman','cashier','inventory_manager','hr_manager','employee','auditor'];

// Default permissions per role. Super Admin can change these per company (stored in tenant DB settings).
const ROLE_PERMISSIONS = {
  super_admin: ['*'],
  admin: ['*'],
  owner: ['*'],
  manager: ['dashboard','customers','products','inventory','sales','pos','purchases','suppliers','employees','accounting','reports','branches'],
  accountant: ['dashboard','customers','suppliers','sales','purchases','accounting','reports'],
  salesman: ['dashboard','customers','products','sales','pos','reports'],
  cashier: ['dashboard','pos','sales','customers'],
  inventory_manager: ['dashboard','products','inventory','purchases','suppliers','reports'],
  hr_manager: ['dashboard','employees','reports'],
  employee: ['dashboard'],
  auditor: ['dashboard','reports','accounting'],
};

// Subscription plans (Super Admin can edit prices/limits from the console)
const PLANS = [
  { id: 'trial',        name: 'Trial',        price_pkr: 0,     duration_days: 14,  max_users: 2,  max_branches: 1, modules: 'core' },
  { id: 'starter',      name: 'Starter',      price_pkr: 2500,  duration_days: 30,  max_users: 3,  max_branches: 1, modules: 'core' },
  { id: 'professional', name: 'Professional', price_pkr: 5000,  duration_days: 30,  max_users: 10, max_branches: 2, modules: 'core+industry' },
  { id: 'business',     name: 'Business',     price_pkr: 10000, duration_days: 30,  max_users: 25, max_branches: 5, modules: 'all' },
  { id: 'enterprise',   name: 'Enterprise',   price_pkr: 25000, duration_days: 30,  max_users: 100,max_branches: 20,modules: 'all' },
  { id: 'custom',       name: 'Custom',       price_pkr: 0,     duration_days: 365, max_users: 0,  max_branches: 0, modules: 'all' },
];

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'JazzCash', 'Easypaisa', 'Cheque', 'Credit (Udhar)'];
const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Gilgit-Baltistan', 'Azad Jammu & Kashmir', 'Islamabad Capital Territory'];

module.exports = { MODULES, CORE_MODULES, BUSINESS_TYPES, ROLES, ROLE_PERMISSIONS, PLANS, PAYMENT_METHODS, PROVINCES };
