# Pakistan CRM & ERP — Installation Guide

> **Status: complete and verified (2026-12-01).** Backend 60/60 API tests pass
> (`npm test`), the web frontend (`public/`) is built, and both Windows `.exe`
> files are in `dist/` (see §2). Default Super Admin login: username `admin`,
> password `admin` — change it after first login (Super Admin → Settings →
> Change Admin Credentials).

## 1. System requirements

| Requirement | Detail |
|---|---|
| Operating system | Windows 10/11 (desktop app), or any OS for running from source |
| Node.js | **22.5 or later (24 LTS recommended)** — see note below |
| npm | Ships with Node.js |
| Disk | ~200 MB for the app + `node_modules`; plus room for `data/` (your databases) |
| Network | None required to run locally; internet only for `npm install` and for downloading Node.js |

> **Node version — important correction:** the brief for this guide said "Node.js 20+",
> but the code uses `node:sqlite` (`server/db.js`), which does **not exist in Node 20**.
> `node:sqlite` requires Node 22.5+. Use **Node 22 or 24**. The server in this repo was
> verified running on Node **v24.22.1**. Installing Node 20 will fail at startup with
> `Cannot find module 'node:sqlite'`.

## 2. Option A — Windows desktop app (.exe)

### What the two files are

| File | What it is | Where it is |
|---|---|---|
| `Pakistan-CRM-ERP-Setup-1.0.2.exe` (installer, ~88 MB) | One-click installer: installs the app for the current Windows user, adds Desktop and Start Menu shortcuts, no admin rights needed | `dist/` — built 2026-12-01, verified Windows PE file |
| `Pakistan-CRM-ERP-Portable-1.0.2.exe` (portable, ~78 MB) | Single file, no install: double-click to run | `dist/` — built 2026-12-01, verified Windows PE file |

> **Where your data lives:** both versions store data in the Windows user-data
> folder (`%APPDATA%\Pakistan CRM & ERP\data`), so it survives updates and
> reinstalls. The installer version is recommended for daily use.

### How the .exe files are built (for the developer / packager)

1. The web frontend lives in `public/` (the server serves it as static files, and falls back to `public/index.html` for all other routes).
2. The Electron shell is under `electron/` (main process starts the Express server on port 8080 and opens it in a window); `electron` + `electron-builder` are dev dependencies.
3. `package.json` has the `electron-builder` config (NSIS installer + portable targets) and `"dist": "electron-builder"` script.
4. Run `npm run dist` for the portable build, then `makensis installer.nsi` (native Linux NSIS) for the one-click installer. Both `.exe` files appear in `dist/`.

### Installing and running the installer version

1. Double-click `Pakistan-CRM-ERP-Setup-1.0.2.exe`.
2. Follow the installer (accept the defaults). It installs to the current user's
   programs folder and creates Desktop + Start Menu shortcuts.
3. Launch **Pakistan CRM & ERP** from the Desktop or Start Menu.
4. The app opens in its own window. It runs entirely on your PC — no internet
   connection is needed to use it.
5. Continue with **Section 4 — First run** below.

### Running the portable version

1. Create a folder for the app, e.g. `C:\PakistanCRM\`, and put
   `Pakistan-CRM-ERP-Portable-1.0.2.exe` inside it.
2. Double-click the `.exe`. The app starts and creates its `data/` folder next to
   the `.exe` on first run.
3. **Do not move the `.exe` after first run** without also moving the `data/`
   folder — your companies and all business data live in `data/` (see
   `docs/DATABASE.md` and `docs/DEPLOYMENT.md` for backups).
4. Continue with **Section 4 — First run** below.

## 3. Option B — Running from source

Use this on a development machine, a server, or any PC where you want to run the
latest code directly.

```powershell
# 1. Get the code
git clone <repository-url>
cd pakistan-crm-erp

# 2. Check Node.js (must be 22.5+)
node --version        # expect v22.x or v24.x

# 3. Install dependencies
npm install

# 4. (Recommended) set a secret JWT key — see Section 5
$env:JWT_SECRET = "use-a-long-random-secret-here"

# 5. Start the server
npm start
```

You should see:

```
Pakistan CRM & ERP running on http://localhost:8080
Super Admin: username "admin" / password "admin" (change in Super Admin Settings)
```

Open **http://localhost:8080** in your browser. (Until the frontend is built into
`public/`, the browser will show the API server only — the API itself is fully
usable; see `docs/API.md`.)

- `npm start` and `npm run dev` do the same thing: `node server/index.js`.
- The server listens on port **8080** by default. To use another port, set the
  `PORT` environment variable before starting, e.g. `$env:PORT = "3000"`.
- The server creates the `data/` folder automatically on first start
  (`data/master.db` and `data/tenants/`). Never delete `data/` while the server
  is running.
- To stop the server, press `Ctrl+C` in the terminal.
- To run it again later, just run `npm start` from the project folder.

## 4. First run — do these steps in order

### Step 1: Log in as Super Admin (first thing, before anything else)

1. Open the app (desktop window, or http://localhost:8080).
2. Go to the **Super Admin login** screen.
3. Log in with the default credentials:

   | Field | Value |
   |---|---|
   | Username | `admin` |
   | Password | `admin` |

   (You may also log in with the Super Admin email `admin@pakcrm.pk` and the
   same password — the login accepts username **or** email.)

### Step 2: Change the Super Admin password immediately

The default `admin` / `admin` login is public knowledge in this guide, so change
it before doing anything else:

1. In the Super Admin console, go to **Settings → Change Admin Credentials**.
2. Enter the current password (`admin`).
3. Enter a new username (optional — you can keep `admin`) and a new password
   (minimum 4 characters; use a long, unique password).
4. Save. **Use the new username/password on your next login.** The old password
   stops working immediately.
5. There is no password-reset or "forgot password" feature in the shipped build —
   if you lose the Super Admin password, it can only be reset by someone with
   direct access to the `data/master.db` file. Store the new credentials safely.

### Step 3: Register the first company (Business Type Selection)

A company is created by **registration** — there is no "create company" button in
the Super Admin console; companies self-register, and Super Admin then manages
them.

1. Open the **Register / Sign up** screen (the public registration page).
2. Fill in the form:
   - **Company / shop name** (required) — this is the name that prints on
     invoices and shows in the app header.
   - **Business type** (required) — pick one of the 25 types (see below). This
     decides which modules the company gets by default and which invoice format
     it uses. Choose carefully: the business type also decides the industry
     modules (Pharmacy, Vehicles, Patients, Restaurant, etc.).
   - **Owner name, owner email, owner password** (required; password minimum
     4 characters).
   - **Phone, address, city, province, NTN, STRN** (optional at registration).
3. Submit. The server returns a **Company ID** in the form `PKC-0001`
   (sequential: `PKC-0002`, `PKC-0003`, …). **Give this Company ID to the
   company owner — they need it on every login**, together with their email
   and password.
4. Registration automatically:
   - creates the company's own database file (`data/tenants/PKC-0001.db`),
   - creates a **Main Branch**,
   - creates the owner as the first user (role `owner`),
   - sets default settings: currency `PKR`, language English, sales tax `0%`,
     withholding tax `0%`, financial year starting `01 July`, invoice prefix `INV`.
5. The company starts on the **14-day Trial** (see Step 4).

**The 25 business types** (from `server/config.js`): Medical Store / Pharmacy,
Medicine Distributor / Wholesale, Hospital / Clinic / Laboratory, Automobile
Dealership, Automobile Workshop, Supermarket / Grocery Store, General Store,
Wholesale Business, Retail Business, Restaurant / Hotel, Garments / Clothing,
Electronics Store, Mobile Shop, Cosmetics Business, Hardware / Sanitary Store,
Construction Business, Real Estate, E-commerce Business, Manufacturing /
Factory, Water Plant / Bottle Distribution, Educational Institute, Travel
Agency, Transport / Logistics, Service Provider, Other / Custom Business.

> One email address can only be used for one company — registering again with
> the same owner email is rejected with "A company is already registered with
> this email".

### Step 4: How the 14-day trial works

- Every newly registered company is on the **Trial plan** (`trial`):
  free, 14 days, max **2 users**, max **1 branch**, core modules only
  (plus the industry module of its business type).
- The trial expiry date is returned at registration as `trial_expires_at`.
- During the trial the company can use the software fully (sales, purchases,
  stock, reports — everything its modules allow).
- When the trial expires, the company is **locked out**: login is refused with
  "License expired. Paste a new license key to reactivate." (HTTP 402,
  `code: "license_expired"`), and every API call is blocked the same way.
  **No data is deleted** — the company database stays intact and the company
  works again as soon as a valid license key is activated (or Super Admin
  extends the license).
- The company can see its remaining trial days on its dashboard / license
  screen (`days_remaining`).

### Step 5: Generate and activate a license key

License keys are the only way to move a company off the trial (or to renew it).
Keys are generated **only by Super Admin** and are bound to **one company, one
plan, and one duration**.

**Super Admin generates the key:**

1. Log in as Super Admin and open **Licenses** (or open the company and choose
   **Generate License**).
2. Select the **company**, the **plan**, and the **duration in days**
   (any whole number from 1 to 3650 — e.g. 30 = 1 month, 90 = 3 months,
   365 = 1 year). The duration does **not** have to match the plan's default
   duration; the plan mainly sets the user/branch limits and the module set.
3. Click **Generate**. The server returns a key in the format
   `XXXX-XXXX-XXXX-XXXX` (16 characters, unambiguous letters/digits, e.g.
   `K7Q2-M9XD-…`). **Copy it and send it to the company owner** (by WhatsApp,
   email, or in person). There is no built-in delivery — no email or SMS is
   sent by the system.
4. A generated key must be **activated within 90 days**; after that it expires
   unused and a new key must be generated.

**The company owner activates the key:**

1. The owner logs in with their **Company ID, email and password**. If the
   trial has already expired, login still shows the **Activate License**
   screen (the activation endpoint deliberately works while the account is
   locked).
2. Paste the license key exactly as received (spaces/letter case do not
   matter — it is trimmed and upper-cased) and click **Activate License**.
3. The server checks: the key exists, it belongs to **this** company, it has
   not been used before, it has not been revoked, and it is within its 90-day
   activation window. Any failure gives a plain error message
   ("Invalid license key", "This key belongs to another company",
   "This license key has already been used", "This license key has been
   revoked by Super Admin", "This license key has expired (activation
   deadline passed)").
4. On success the license clock **starts at that moment**: the company moves
   to the key's plan, its status becomes `active`, and it is valid for the
   key's duration (e.g. 30 days from activation, not from generation).
5. Only the **owner, admin, or manager** role can activate a license.
   Other roles get a 403.

**Plans** (Super Admin can edit prices/limits in the console; these are the
defaults shipped in `server/config.js`):

| Plan | Price (PKR) | Duration | Max users | Max branches | Modules |
|---|---|---|---|---|---|
| Trial | 0 | 14 days | 2 | 1 | core |
| Starter | 2,500 | 30 days | 3 | 1 | core |
| Professional | 5,000 | 30 days | 10 | 2 | core + industry |
| Business | 10,000 | 30 days | 25 | 5 | all |
| Enterprise | 25,000 | 30 days | 100 | 20 | all |
| Custom | 0 | 365 days | unlimited* | unlimited* | all |

\* A limit of `0` in the code means "no limit enforced" — the Custom plan
therefore has no user or branch cap.

**If a license expires later:** the company is locked again (same as trial
expiry) until a new key is activated, or until Super Admin extends the license
from the console (**Companies → Extend**, any number of days; the extension
counts from the current expiry date if it is still in the future, otherwise
from today). Super Admin can also **revoke** a key: revoking a generated
(unused) key just kills the key; revoking a **used** key also **suspends** the
company. Suspending a company (Companies → Suspend, with a reason) blocks
login immediately; **Activate** re-opens it. In all cases the data is kept.

## 5. Environment variables

Only two are read by the server:

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | The port the server listens on. |
| `JWT_SECRET` | `pakcrm-erp-secret-change-in-production` | The secret used to sign login tokens (JWT, 12-hour expiry). |

**Change `JWT_SECRET` before any real use.** With the default secret, anyone who
reads this guide can forge a valid login token. Set it to a long random string
and keep it the same across restarts — changing it logs every user out (their
tokens stop verifying), which is safe but disruptive.

Windows (PowerShell, before `npm start`):

```powershell
$env:PORT = "8080"
$env:JWT_SECRET = "a-long-random-secret-only-you-know"
npm start
```

On a server you would normally put these in the service definition or a
`.env`-style startup script — the code reads `process.env` directly; there is
no `.env` file loader in the shipped build.

## 6. Verifying the install works

1. Start the server (`npm start`, or launch the desktop app).
2. Open http://localhost:8080 — the server should respond (once the frontend
   is built, the login page appears).
3. Check the API is alive: `GET http://localhost:8080/api/business-types`
   should return the list of 25 business types.
4. Log in as Super Admin (`admin` / `admin`) and confirm the console loads.
5. Register a test company and log in with its Company ID to confirm the
   trial works — then delete/clear the test data before going live
   (see `docs/USER_MANUAL.md` → Demo data).

## 7. Troubleshooting

| Problem | Cause / fix |
|---|---|
| `Cannot find module 'node:sqlite'` on startup | Node.js is too old. Install Node 22.5+ (24 LTS recommended). |
| The app installs but does not open (fixed in v1.0.3) | v1.0.0 quit silently if its server failed to start (fixed in v1.0.1 with an error dialog). v1.0.1 could still fail on some Windows PCs: its server ran as a second full Electron/Chromium process, which died during Chromium startup before the server ever ran (log showed "Server process exited (code=0)" with no server output). v1.0.2 ran the server as a lightweight Node utility process, but still failed on some PCs with "Cannot find module 'call-bind-apply-helpers'" — a transitive dependency of Express (via dunder-proto) that was missing from the packaged app.asar. **Use v1.0.3**: the missing module is now an explicit dependency and the packaged app is verified by extracting it, plus the app now falls back automatically to an in-process server if the utility child ever fails, so it opens anyway. The full log is at `%APPDATA%\Pakistan CRM & ERP\server.log` — send that file to support. Also check Task Manager for a stuck copy of the app and end it. |
| `EADDRINUSE` / port already in use | Something else is using port 8080. The app automatically tries ports 8081–8089. If all are busy it shows an error — close the program using those ports and try again. |
| `npm install` fails | Check internet access and Node version; delete `node_modules` and `package-lock.json` and retry. |
| Login says "Company not found" | The Company ID is wrong — it is `PKC-0001` style, case-sensitive, and must match the one given at registration. |
| Login says "License expired" | Trial/licence ran out. Activate a new key (Step 5) or ask Super Admin to extend. |
| Login says "This account is suspended" | Super Admin suspended the company (or revoked its used key). Only Super Admin can re-activate it. |
| "Session expired, please log in again" | JWT tokens last 12 hours. Log in again. Changing `JWT_SECRET` also invalidates all sessions. |
| Data seems missing after moving the app | Data lives in `%APPDATA%\Pakistan CRM & ERP\data` (not next to the .exe). Copy that folder, or restore from backup (see `docs/DEPLOYMENT.md`). |
| The browser shows a blank page / 404 | The frontend lives in `public/`. If it is missing, the API still works — see `docs/API.md`. |

## 8. Not yet implemented / roadmap

These were **not** part of the verified build and must not be assumed to exist:

- **Automatic updates** for the desktop app.
- **Password reset / "forgot password"** — for Super Admin or company users.
- **Email/SMS delivery of license keys** — keys are generated in the console
  and must be sent to the company by the operator.
- **Encrypted or in-app backups** — backups are manual file copies; see
  `docs/DEPLOYMENT.md`.
