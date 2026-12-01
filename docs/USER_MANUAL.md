# Pakistan CRM & ERP — User Manual

> **A note on this manual:** the backend API is complete and verified, and this
> manual describes the product exactly as the API defines it. The web frontend
> (`public/`) is still being built, so the screens described below are the screens
> the frontend provides, driven by the endpoints in `docs/API.md`. Screen names
> and button labels may differ slightly in the finished UI; the *behaviour* —
> what you can and cannot do, and what the server allows — is as written here.

---

## THE GOVERNING RULE — read this first

> **Super Admin controls ALL configuration. Clients just run the software.**
>
> Invoice layout, business/shop name, branding and logo, tax rates, currency,
> financial year, invoice prefix, NTN/STRN, modules, report templates, role
> permissions, company settings, users, branches, plans and licenses are all
> **Super Admin-only**. A company user can run daily operations — sales,
> purchases, customers, products, stock, viewing reports — and change only two
> things about themselves: their own password/display name, and their own
> language preference (English/Urdu).
>
> In the company app, configuration fields are **read-only or hidden**, with a
> note *"Only Super Admin can change this"*. This is not just a UI choice: **the
> server rejects protected changes with HTTP 403**. For example, a client
> sending `PUT /api/settings` with `currency`, `sales_tax_rate`, `company_name`
> or any other protected field gets `403 — "Only Super Admin can change: ….
> Clients just run the software."`, and `PUT /api/role-permissions` from a
> client always returns 403. If you are a company user and you need a setting
> changed, contact Super Admin — there is no way to change it from your login.

---

## Default logins

| Who | How to log in | Default credentials |
|---|---|---|
| **Super Admin** | Super Admin login screen — username (or email) + password | Username `admin`, password `admin` (email `admin@pakcrm.pk` also works). **Change this immediately on first run** — see Installation Guide, Section 4, Step 2. |
| **Company owner** | Company login screen — **Company ID** + email + password | Company ID `PKC-0001` (given at registration), email and password chosen by the owner at registration. There is no default company password. |

Sessions last **12 hours**; after that you log in again ("Session expired,
please log in again"). There is no "remember me" and no password-reset
feature — if you forget a password, Super Admin (for company users) or
someone with database access (for Super Admin) must fix it.

---

# Part A — Super Admin manual

Super Admin is the operator of the whole platform: every company, every plan,
every license key. Log in at the Super Admin login screen.

## A1. Dashboard (console home)

The console home shows, live from the master database:

- **Total companies** and a breakdown **by status** (`trial`, `active`,
  `suspended` — the counts come from `license_status`).
- **Licenses** broken down by key status (`generated`, `used`, `revoked`,
  plus expired ones computed from dates).
- **Recent companies** — the 10 most recently registered, newest first.

From here you can open any company, go to Plans, Licenses, or the Audit Log.

## A2. Companies

**Companies list** — every registered company, newest first, with its name,
business type, plan, license status, expiry date, and enabled modules.

**Opening a company** shows:

- The company record (name, business type, owner, contact details, NTN/STRN,
  plan, license key, license status and expiry, suspension reason if any).
- **Counts**: number of users, customers, products, sales and purchases in
  that company's database.
- Its current license status (plan name, days remaining, expired or not).

**There is no "create company" button.** Companies are created by
registration (see Installation Guide, Section 4, Step 3). Your job starts
after a company registers: give it a license, set it up, and manage it.

### Suspend / Activate

- **Suspend** (with a reason): blocks the company immediately. Its users
  cannot log in ("This account is suspended. Contact Super Admin.") and all
  API access is refused. **Data is kept** — nothing is deleted.
- **Activate**: re-opens a suspended company. Note that Activate only clears
  the suspension; it does not change the license expiry date — if the license
  itself has also expired, the company stays locked until a key is activated
  or the license is extended.

### Extend

Adds days to a company's license. If the current expiry date is still in the
future, the days are added to it; if it has already passed, they are added
from today. Extending also updates the expiry date of the company's used
license key, and clears any suspension.

### Change plan

Assigns a different plan to the company (Trial, Starter, Professional,
Business, Enterprise, Custom, or any plan you created). Changing the plan
changes the **user and branch limits** that are enforced when users/branches
are created, and the module set the plan allows. It does **not** change the
license expiry date and does not itself generate a key — a company still
needs a valid, unexpired license to log in.

### Modules on/off

Each company has an **enabled modules** list, set by default from its
business type at registration. You can switch individual modules on or off
per company (only real module ids are accepted — unknown names are ignored).
If a module is off, the company's users get `403 — "Module not enabled for
your business type"` when they try to use it. Use this to, for example, give
a pharmacy the `pharmacy` module, or to hide a module a company has not paid
for.

### Renaming a business

The company/shop name is **Super Admin-only** — clients cannot rename their
own shop. Use **Rename** on the company: the new name is saved in the master
database **and** synced into the company's own settings, so it is the name
that prints on invoices/receipts and shows in the app header.

## A3. Plans

Plans define what a company may have: price (PKR), duration (days), maximum
users, maximum branches, and module set (`core`, `core+industry`, `all`).

- **View / edit the built-in plans** (Trial, Starter, Professional, Business,
  Enterprise, Custom) — prices and limits are editable.
- **Create a new plan** with an id, name, price, duration, user/branch
  limits, module set, and active flag. The id is the plan's key — use a short
  lowercase id (e.g. `gold`).
- The **Trial** plan is special: every registration starts on it (14 days,
  2 users, 1 branch, core modules).
- A plan limit of **0 means "no limit"** for that item (that is how the Custom
  plan is unlimited for users and branches).
- The limits are **enforced**: creating a user fails with
  `403 — "Plan limit reached (N users). Upgrade the plan first."` when the
  company already has that many active users, and the same for branches.

Default plans:

| Plan | Price (PKR) | Duration | Max users | Max branches | Modules |
|---|---|---|---|---|---|
| Trial | 0 | 14 days | 2 | 1 | core |
| Starter | 2,500 | 30 days | 3 | 1 | core |
| Professional | 5,000 | 30 days | 10 | 2 | core + industry |
| Business | 10,000 | 30 days | 25 | 5 | all |
| Enterprise | 25,000 | 30 days | 100 | 20 | all |
| Custom | 0 | 365 days | unlimited | unlimited | all |

## A4. Licenses — generate, activate, revoke, extend

Licenses are the product's payment mechanism. A license key is a 16-character
code in the format `XXXX-XXXX-XXXX-XXXX`, generated only by Super Admin,
bound to **one company, one plan, and one duration**.

### Generate a license key

1. Open **Licenses → Generate** (or generate from the company page).
2. Choose the **company**, the **plan**, and the **duration** — the preset
   buttons give 3 months (90 days), 6 months (180 days), 1 year (365 days),
   **♾️ Lifetime (never expires)**, or type any custom number of days from
   1 to 3650.
3. Generate. The key is shown once — **copy it and send it to the company
   owner** yourself (WhatsApp, email, in person). The system sends nothing.
4. A generated key must be **activated within 90 days**. After that it is
   dead (status shows as expired) and you must generate a new one. This
   90-day activation window applies to Lifetime keys too — "Lifetime" means
   the license never expires *after activation*.

### Lifetime licenses (v1.0.1)

A Lifetime license **never expires**: it has no expiry date, the dashboard
shows **♾️ Lifetime** instead of days remaining, and the app never shows the
license-expired lock screen for it. Super Admin can still **revoke/suspend**
a Lifetime license at any time (revoke a used Lifetime key suspends the
company, exactly like a timed key). Extending a Lifetime license is refused —
there is nothing to extend. A revoked Lifetime company can be re-activated
by Super Admin and stays Lifetime.

### Activation (done by the company, not by you)

The owner pastes the key on the company's **Activate License** screen.
Activation is validated server-side: the key must exist, belong to that
company, be unused, not be revoked, and be within its 90-day window. The
license clock **starts at activation**, not at generation — a 30-day key
activated today expires 30 days from today. Only the owner, admin or manager
role can activate. See Installation Guide, Section 4, Step 5 for the full
step-by-step.

### License list

All keys, newest first, with a **computed status**:

| Status | Meaning |
|---|---|
| `generated` | Created, not yet used, still within its 90-day activation window |
| `used` | Activated and still valid |
| `expired` | Either a used key whose expiry date has passed, or a generated key whose 90-day activation window has passed |
| `revoked` | Cancelled by Super Admin (see below) |

### Revoke

Revoking a key (with a reason) marks it `revoked`. If the key was **already
used**, the company is **also suspended** immediately (license status
`suspended`, reason "License revoked by Super Admin"). Data is kept. To undo
this, re-activate the company and issue a new key — revocation itself cannot
be undone.

### Extend

See A2 — extending adds days to the company's license and updates the used
key's expiry date to match. Extending a **Lifetime** license is refused
(it never expires).

### Print formats — A4 and thermal receipts (v1.0.1)

Every invoice can be printed in **two formats**:

- **A4 print** — the full professional invoice on normal A4 paper
  (same layout as the Download PDF invoice).
- **Thermal print** — a narrow **80mm receipt** for thermal receipt
  printers: shop name, date, items, total, payment method — compact
  receipt style.

Where to print: open any invoice (**Dashboard → Recent Sales → View /
Print**, or **Sales** list) and choose **Print A4** or **Print Thermal
(80mm)** — or **Print (Default)** for the company's default format.
Right after a sale, the sale-saved panel also has a **🖨 Print Invoice
(A4 / Thermal)** button. **Download PDF** is unchanged.

The **default print format** is a per-company setting that only Super
Admin can change: **Super Admin → Invoice settings → Default Print
Format** (`A4` or `Thermal (80mm)`). Clients see the setting read-only.
The cashier can still pick A4 or Thermal on each individual print — the
default only decides what "Print (Default)" uses.

## A5. Invoice settings (per company)

For each company you control exactly what its invoices look like:

- **Template** — the invoice template name (default `standard`; the business
  type also suggests a format — `pharmacy`, `distributor`, `hospital`,
  `vehicle`, `service`, `restaurant`, `pos` — but the stored template is what
  you set here).
- **Header text** and **footer text** — printed at the top/bottom of every
  invoice (default footer: "Thank you for your business.").
- **Show tax lines** — whether the sales-tax line appears on the invoice
  (default on).
- **Show NTN** — whether NTN/STRN appear (default on).
- **Show logo** and **logo URL** — whether a logo is printed, and where it
  comes from (default off, no URL).
- **Fields** — which sections appear on the invoice; default
  `invoice_no, date, customer, items, totals, payment`.
- **Default Print Format** (v1.0.1) — `A4` or `Thermal (80mm)`; decides
  what "Print (Default)" prints. The cashier can still pick either format
  on each individual print (see A4, "Print formats").

Clients see these settings **read-only**; they cannot change a single field.
The PDF invoice (`GET /api/sales/:id/invoice.pdf`) is built from exactly these
settings plus the company name from the master record.

## A6. Company settings — tax, currency, logo

Per company, you set (clients cannot touch any of these):

| Setting | Default at registration | Notes |
|---|---|---|
| Currency | `PKR` | Shown on invoices and reports |
| Sales tax rate (%) | `0` | Applied automatically to every sale unless the sale passes its own `tax_rate` |
| Withholding tax rate (%) | `0` | Stored for the company's tax records |
| Financial year start | `07-01` (1 July) | Pakistan financial year |
| Invoice prefix | `INV` | Sale invoices are numbered `INV-00001`, `INV-00002`, … (purchases are always `PUR-00001`, …) |
| Logo | (empty) | Company logo used for branding/invoices |
| Phone, address, city, province, NTN, STRN | As given at registration | Printed on invoices; phone/address/city/province/NTN/STRN are also kept in the master company record |

## A7. Report settings

For each company you choose **which reports it may run** and its
**default date range**. The full report list is: Daily, Sales, Purchases,
Profit & Loss, Cash Flow, Income & Expense, Customer Ledger, Supplier
Ledger, Outstanding, Tax, Inventory, Employee Performance, Audit
(13 reports — see Part B, Section B7 for what each contains).

If a report is disabled for a company, its users get
`403 — "This report is not enabled for your company by Super Admin"` when
they try to open it. If no report settings have ever been saved for a
company, **all reports are allowed** (that is the default). Default range
is `month` unless you change it.

## A8. Role permissions

Each company has a **role → modules** permission matrix. Defaults (from
`server/config.js`, per role):

| Role | Can access |
|---|---|
| super_admin, admin, owner | Everything (`*`) |
| manager | dashboard, customers, products, inventory, sales, pos, purchases, suppliers, employees, accounting, reports, branches |
| accountant | dashboard, customers, suppliers, sales, purchases, accounting, reports |
| salesman | dashboard, customers, products, sales, pos, reports |
| cashier | dashboard, pos, sales, customers |
| inventory_manager | dashboard, products, inventory, purchases, suppliers, reports |
| hr_manager | dashboard, employees, reports |
| employee | dashboard only |
| auditor | dashboard, reports, accounting |

You can override the matrix per company (stored in the company's own
`settings` as `role_permissions`). Two extra rules are hard-coded and cannot
be changed here: **deleting** any record requires owner, admin or manager,
and **license activation** requires owner, admin or manager. Note also that a
role can only use a module if the module is both **enabled for the company**
(A2) and **allowed for the role** — both checks must pass.

## A9. Users (per company)

Clients **cannot create logins** — only you can.

- **List** a company's users: name, email, role, branch, active/inactive,
  created date. Passwords are never shown (they are stored as bcrypt hashes).
- **Create a user**: name, email, password (minimum 4 characters), role, and
  branch. Roles available: owner, admin, manager, accountant, salesman,
  cashier, inventory_manager, hr_manager, employee, auditor (you cannot
  create a second `super_admin` from here). The email must be unique within
  the company, and the company's **plan user limit is enforced** (see A3).
- **Deactivate / Activate** a user: a deactivated user cannot log in
  (their account stays in the database). Use this instead of deleting —
  there is no delete-user endpoint.
- The first user of every company is its **owner**, created at registration.

## A10. Branches (per company)

- **List** a company's branches (the first one, "Main Branch", is created
  automatically at registration and marked as the main branch).
- **Create a branch**: name (required), address, city, phone. The company's
  **plan branch limit is enforced** (see A3).
- Clients can only **view** their branches (they need the list to pick a
  branch at the POS); they cannot add, edit or delete branches.
- There is no edit/delete-branch endpoint in the shipped build.

## A11. Audit log

The Super Admin audit log records the last **300** master-level events,
newest first: who did it, their role, the action, the target company, details,
and when. It records registrations, suspensions/activations, extensions,
module/plan/name/settings changes, user creation, license generation /
activation / revocation / extension, and Super Admin credential changes.
(Each company also has its own audit log inside its database for day-to-day
record creates and password changes — see `docs/DATABASE.md`.)

## A12. Changing the Super Admin credentials

**Settings → Change Admin Credentials.** Enter the current password, then a
new username (optional) and/or a new password (minimum 4 characters). The
new username must not already be taken by another Super Admin. The change
takes effect immediately — use the new credentials on your next login.
There is no password-reset feature; keep the new credentials somewhere safe.

---

# Part B — Company user manual

You are a shop/business user. You log in with your **Company ID**, your
**email**, and your **password**. Your Company ID looks like `PKC-0001` and
was given to you when the business was registered — you need it on every
login, so keep it written down somewhere safe.

## B1. Login and the Activate License screen

1. Open the app and choose **Company Login**.
2. Enter your **Company ID**, **email**, and **password**, then log in.
3. If your trial or license has **expired**, you will not get into the app.
   Instead you see the **Activate License** screen with the message
   "License expired. Paste a new license key to reactivate." Your data is
   safe — nothing is deleted.
   - Paste the license key Super Admin gave you (format
     `XXXX-XXXX-XXXX-XXXX`) and click **Activate License**. The key must be
     one generated for **your** company; a key for another business will be
     rejected.
   - Only the **owner, admin or manager** can activate a license. If your
     role is cashier, salesman, accountant, etc., ask the owner to do it.
   - If the account is **suspended** (not just expired), activation will not
     help — contact Super Admin.
4. After login you land on the **Dashboard**. Your login session lasts
   12 hours.

## B2. Dashboard

The dashboard shows today's and this month's business at a glance:

- **Today**: number of invoices, total sales, cash collected.
- **This month**: number of invoices, total sales.
- **Outstanding** (money customers owe you) and **Payable** (money you owe
  suppliers).
- **Low stock** count, **expiring soon** count (products expiring within
  30 days), and total **stock value** (stock × cost).
- **Recent sales** (last 8), a **14-day sales chart**, and **top 5 products**
  by sales value.

Everything on the dashboard is live data from your own database.

## B3. POS sale — making a sale

1. Open **POS / Billing** (or **Sales → New Sale**).
2. Pick the **branch** (your branches are listed; Super Admin manages them)
   and, if the customer is a known one, pick the **customer** — or leave it
   as **Walk-in**.
3. Add items: choose a product and quantity. The price comes from the product
   by default; you can override the price and add a per-item discount.
   - If there is **not enough stock**, the sale is refused with
     "Not enough stock for … (have N)" — nothing is saved. Add stock first
     (via a purchase) or reduce the quantity.
4. The app applies the bill discount (if any) and the **sales tax rate**
   set by Super Admin (unless a different rate is entered for this sale).
5. Enter how much the customer **paid** and the **payment method**: Cash,
   Bank Transfer, JazzCash, Easypaisa, Cheque, or Credit (Udhar).
   - Paying the full amount marks the sale **paid**; paying part marks it
     **part_paid**; paying nothing marks it **credit**.
   - You cannot enter a paid amount larger than the total.
   - Any unpaid balance is added to the customer's **balance** (udhar) and
     shows in the Outstanding report.
6. Save. The server (in one transaction):
   - creates the sale with an invoice number (`INV-00001`, `INV-00002`, …),
   - **decreases the stock** of every item sold,
   - records the payment in the ledger,
   - updates the customer's balance.
7. **Print / download the invoice**: every sale has a professional PDF
   invoice (`Invoice → Download PDF`) built from Super Admin's invoice
   settings — company name, header/footer text, address, phone, NTN/STRN,
   item lines, subtotal, discount, sales-tax line, total, paid and balance.

## B4. Purchase — buying stock

1. Open **Purchases → New Purchase**.
2. Pick the **supplier** and branch, add items with quantity and cost
   (batch number and expiry date can be entered per item — important for
   pharmacies).
3. Enter the discount and tax (if any), how much you paid, and the payment
   method. Status works like sales: `paid`, `part_paid`, or `credit`.
4. Save. The server creates the purchase (`PUR-00001`, …), **increases the
   stock** of every item (and updates batch/expiry where given), records the
   payment, and adds any unpaid amount to the supplier's balance.

## B5. Customers, products and stock

- **Customers**: add/edit customers (name, phone, email, address, city,
  province, NTN). Each customer has a **balance** (money they owe you) and
  **loyalty points** (used by the supermarket/retail types). Search by name,
  phone or city. To record a recovery (udhar collection), use
  **Payments → Receive Payment**: choose the customer, amount, method and
  direction — the customer's balance is reduced.
- **Suppliers**: same idea — name, phone, email, address, city, province,
  NTN, balance (money you owe them). Paying a supplier reduces the balance.
- **Products**: name, SKU, barcode, category, cost, price, stock,
  low-stock level (default 5 — products at or below this count appear on the
  dashboard as low stock), batch number and expiry date. Extra fields depend
  on your business type — e.g. pharmacies get manufacturer/generic name,
  mobile shops get IMEI and warranty, garments get size/color, electronics
  get warranty/serial number.
- **Stock** is never typed in by hand for sales/purchases — it moves only
  through sales (down) and purchases (up), so it always matches your
  invoices. You can correct a product's stock figure directly on the product
  record if a physical count disagrees.
- **Deleting** a record (customer, product, etc.) is allowed only for the
  owner, admin or manager roles.
- **Employees and expenses** are recorded the same way (employees: name, role,
  phone, email, salary, joining date, branch; expenses: title, category,
  amount, date, branch, note). Expenses feed the Profit & Loss and
  Income & Expense reports.
- Industry screens (prescriptions, vehicles, service records, patients,
  appointments, lab tests, properties, courses, bookings, shipments,
  projects, service jobs, work orders, restaurant tables) appear only if
  your business type includes that module — see the Installation Guide's
  business-type list.

## B6. Demo data

If your company is new and empty, the owner/admin can load **demo data**
(6 sample products, 3 sample customers, 2 suppliers, 2 employees, 1 rent
expense) to try the screens out. It is clearly labelled DEMO.

- **Load demo data**: owner/admin only, and only once (loading it twice is
  refused).
- **Clear demo data**: owner/admin only. It deletes **all** business records
  (sales, purchases, payments, customers, suppliers, products, employees,
  expenses and all industry records) and resets the demo flag. Your **users,
  branches and settings are kept**. Use it before going live so the sample
  data does not pollute your real accounts — and never use it on a live
  company, because it deletes real data too.

## B7. Reports and exports

Open **Reports**, pick a report and a date range, and optionally filter by
branch, employee, customer or supplier.

**Date ranges:** Today, Yesterday, This Week (Monday–today), This Month,
Previous Month, This Year, Custom (from/to dates), or all time (default).

| Report | What it shows |
|---|---|
| Daily | Sales invoices, sales total, cash collected, purchase invoices, purchases total, expenses, net cash — for the chosen day/range |
| Sales | Every sale: invoice, date, customer, payment method, status, subtotal, discount, tax, total, paid. Totals: invoices, total sales, received |
| Purchases | Every purchase: invoice, date, supplier, payment, status, total, paid |
| Profit & Loss | Total sales, discount given, cost of goods sold (from product cost), gross profit, operating expenses, net profit |
| Cash Flow | Every payment in/out with date, type, direction, method, amount, reference. Totals: cash in, cash out, net |
| Income & Expense | Expense lines (date, title, category, amount, note) and total expenses |
| Customer Ledger | For one customer (or all): date, invoice, billed, paid, balance per sale; totals billed/paid/outstanding |
| Supplier Ledger | Same for suppliers; totals billed/paid/payable |
| Outstanding | Customers who owe you (name, phone, city, amount) and suppliers you owe, with receivable/payable totals |
| Tax | Sales-tax collected per sale (date, invoice, subtotal, tax, total) with totals |
| Inventory | Every product: stock, low-stock level, cost, price, stock value, batch, expiry. Totals: products, stock value, retail value |
| Employee Performance | Per employee: number of sales, total sales, amount collected |
| Audit | Your company's audit log (who did what, when) — up to 500 rows for the chosen range |

**Exports:** every report can be downloaded as **CSV**, **Excel (.xlsx)** or
**PDF** (landscape A4). The PDF export lists at most 200 rows; CSV/Excel
include all rows. If a report is disabled for your company by Super Admin,
opening it gives `403 — "This report is not enabled for your company by
Super Admin"`.

## B8. License status

Your **License** screen (or the dashboard badge) shows: your plan name,
license status (`trial` / `active` / `suspended`), your license key (if one
is active), the expiry date, and **days remaining** — or **♾️ Lifetime** if
your license never expires. Check it regularly — when a timed license hits
zero the app locks and you must activate a new key (B1). A Lifetime license
never locks.

## B9. Profile — password and language

- **Change password**: enter your current password and a new one (minimum
  4 characters). You can also change your display name on the same screen.
  This changes **your own** login only.
- **Language toggle**: you can switch your own interface language between
  **English (`en`) and Urdu (`ur`)**. This is the *only* setting a company
  user can change — everything else on the Settings screen is read-only
  ("Only Super Admin can change this"). Changing the language is saved in
  your company's settings as your preference.

## B10. What company users cannot do (summary)

- Change the business name, currency, tax rates, financial year, invoice
  prefix, logo, phone/address/city/province, NTN/STRN.
- Change invoice layout, header/footer, tax lines, or logo on invoices.
- Change which reports are available or the default date range.
- Change role permissions.
- Create, deactivate or manage user logins.
- Create, edit or delete branches.
- Change modules on/off or change the plan.
- Generate, revoke or extend license keys (you can only *activate* a key
  Super Admin generated for you).

All of these are Super Admin's job — contact Super Admin if you need one
changed. The server enforces this with 403 responses even if the app screen
tried to offer it.

## B11. Not yet implemented / roadmap

- **Password reset ("forgot password")** — for company users and Super Admin.
- **User profile photos / signatures**, SMS/WhatsApp receipts, barcode
  printing — none of these exist in the shipped build. (Thermal-printer
  support **does** exist since v1.0.1: Print Thermal (80mm) on any invoice —
  see A4, "Print formats".)
- **Per-device or per-session limits** — any number of devices can log in
  with the same credentials at the same time.
- **Automatic backups / encrypted backups** — back up the `data/` folder
  manually (see Deployment Guide).
- **Notifications** (low-stock alerts, license-expiry reminders) — the
  dashboard shows the numbers; nothing sends you a message.
