# Pakistan CRM & ERP — API Contract (for the frontend)

Base URL: same origin (the backend serves the frontend). All JSON unless noted.
Auth: `Authorization: Bearer <JWT>` header. Errors: `{ "error": "..." }` (+ `code: "license_expired"` with HTTP 402 when a license has expired).

## Auth & public
- `GET /api/business-types` → 25 types: `{id, name, icon, modules[], invoice}`.
- `GET /api/plans` → plans from DB.
- `GET /api/meta` → `{payment_methods, provinces, roles}`.
- `POST /api/register` `{company_name, business_type, owner_name, owner_email, owner_password, phone, address, city, province, ntn, strn}` → `{company_id, business_type, trial_expires_at}`. Starts 14-day Trial.
- `POST /api/login` `{company_id, email, password}` → `{token, user, company}`. 402 + `code:"license_expired"` when expired.
- `POST /api/super-admin/login` `{username, password}` → `{token, admin}`. **Default: username `admin`, password `admin`.**

## Tenant (header: Bearer token from /api/login)
- `GET /api/me` → `{user, company{... enabled_modules[]}, business_type, settings, report_settings, license{plan_id, plan_name, license_status, license_key, expires_at, days_remaining, expired}}`.
- `POST /api/profile/change-password` `{current_password, new_password?, new_name?}` → own password/name change.
- `GET /api/license/status` → `{license}` (same shape as above).
- `POST /api/license/activate` `{license_key}` → activates (owner/admin/manager only). Works even when locked.
- `GET /api/dashboard` → `{today{invoices,total,collected}, month{invoices,total}, outstanding, payable, low_stock, expiring_soon, stock_value, recent_sales[], sales_chart[{d,total}], top_products[]}`.
- `GET /api/branches` → read-only branch list.
- `GET /api/settings` → `{settings, read_only:true}` (ALL settings read-only for clients).
- `PUT /api/settings` → ONLY `{language: "en"|"ur"}` is accepted. Any protected field (company_name, currency, sales_tax_rate, withholding_tax_rate, financial_year_start, invoice_prefix, logo, phone, address, city, province, ntn, strn) → **403**.
- `GET /api/role-permissions` → read-only matrix. `PUT /api/role-permissions` → always **403** (Super Admin only).
- `GET /api/invoice-settings` → `{company_name, invoice_settings, read_only:true}`.
- Generic CRUD `GET|POST|PUT|DELETE /api/:entity` and `GET /api/:entity/:id`, entities: customers, suppliers, products, employees, expenses, prescriptions, vehicles, service_records, patients, appointments, lab_tests, properties, courses, bookings, shipments, projects, service_jobs, work_orders, restaurant_tables, payments. List supports `?q=&limit=&offset=`. `extra` fields are JSON strings. **No `users` or `branches` entity for clients** (Super Admin manages those).
- `POST /api/sales` `{customer_id, branch_id, items:[{product_id, qty, price?, discount?}], discount?, tax_rate?, paid?, payment_method, date?, extra?}` → `{sale_id, invoice_no, total, paid, status}`. Stock is decremented server-side; insufficient stock → 400.
- `POST /api/purchases` `{supplier_id, branch_id, items:[{product_id, qty, cost?, batch_no?, expiry_date?}], discount?, tax?, paid?, payment_method, date?}` → stock incremented.
- `POST /api/payments/receive` `{type, party_type:"customer"|"supplier", party_id, amount, method, direction:"in"|"out", ref?, date?}` → records recovery/payment, updates balance.
- `GET /api/reports/:name?range=today|yesterday|week|month|prev_month|year|custom&from&to&branch_id&user_id&customer_id&supplier_id` → `{report:{title, columns[], rows[], totals{}}}`. Names: daily, sales, purchases, profit_loss, cash_flow, income_expense, customer_ledger, supplier_ledger, outstanding, tax, inventory, employee_performance, audit. A report disabled by Super Admin → **403**.
- `GET /api/reports/:name/export?format=csv|xlsx|pdf&...same filters` → file download.
- `GET /api/sales/:id/invoice.pdf` → professional PDF invoice (name/header/footer/tax lines from Super Admin invoice settings).
- `POST /api/seed-demo` / `POST /api/clear-demo` → demo data load/clear (owner/admin only).

## Super Admin (header: Bearer token from /api/super-admin/login)
- `GET /api/super-admin/stats` → `{total_companies, by_status, licenses, recent[]}`.
- `GET /api/super-admin/companies` → all companies (enabled_modules parsed).
- `GET /api/super-admin/companies/:id` → `{company, counts{users,customers,products,sales,purchases}, license}`.
- `POST /api/super-admin/companies/:id/suspend` `{reason}` / `POST .../activate` / `POST .../extend` `{days}`.
- `PUT /api/super-admin/companies/:id/modules` `{modules[]}` — modules on/off per company.
- `PUT /api/super-admin/companies/:id/plan` `{plan_id}`.
- `PUT /api/super-admin/companies/:id/name` `{name}` — business/shop name (Super Admin only).
- `GET|PUT /api/super-admin/companies/:id/invoice-settings` — `{template, header_text, footer_text, show_tax_lines, show_ntn, show_logo, logo_url, fields[]}`.
- `GET|PUT /api/super-admin/companies/:id/settings` — `{currency, sales_tax_rate, withholding_tax_rate, financial_year_start, invoice_prefix, logo, phone, address, city, province, ntn, strn}`.
- `PUT /api/super-admin/companies/:id/report-settings` `{enabled_reports[], default_range}`.
- `PUT /api/super-admin/companies/:id/role-permissions` `{permissions:{role:[modules]}}`.
- `GET|POST /api/super-admin/companies/:id/users` — create user `{name, email, password, role, branch_id}` (roles: owner, admin, manager, accountant, salesman, cashier, inventory_manager, hr_manager, employee, auditor). `POST .../users/:userId/deactivate|activate`.
- `GET|POST /api/super-admin/companies/:id/branches` — `{name, address, city, phone}`.
- `GET|POST /api/super-admin/plans` — `{id, name, price_pkr, duration_days, max_users, max_branches, modules, active}`.
- `POST /api/super-admin/licenses/generate` `{company_id, plan_id, duration_days}` → `{license:{license_key}}`. Key format `XXXX-XXXX-XXXX-XXXX`.
- `GET /api/super-admin/licenses` → all keys with `computed_status` (generated/used/expired/revoked).
- `POST /api/super-admin/licenses/:id/revoke` `{reason}`.
- `POST /api/super-admin/change-credentials` `{current_password, new_username?, new_password?}` — change Super Admin login.
- `GET /api/super-admin/audit` → audit log (latest 300).
- `GET /api/super-admin/business-types` → `{types, modules}`.

## Governing rule (enforce in UI too)
Super Admin controls ALL configuration (invoice, name, branding/logo, modules, report templates, tax, plans, licenses, roles/permissions, company settings, users, branches). Clients only run daily operations (sales, purchases, customers, products, stock, reports viewing). In the client app, config fields are read-only or hidden, with a note "Only Super Admin can change this". The server already rejects protected changes with 403 — the UI must not offer them.
