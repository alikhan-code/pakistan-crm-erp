# Pakistan CRM & ERP — Deployment Guide

## 1. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Client: browser (http://localhost:8080) or Electron desktop app│
│  Frontend: static files served from public/ (SPA fallback to     │
│  public/index.html) — NOT YET BUILT; public/ is currently empty │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTP, same origin
┌──────────────────────────────▼──────────────────────────────────┐
│  Server: Express 5 (server/index.js), port 8080 (env PORT)      │
│  ┌─────────────┐ ┌─────────────┐ ┌──────────────┐ ┌───────────┐  │
│  │ auth.js     │ │ license.js  │ │ reports.js   │ │ config.js │  │
│  │ JWT+bcrypt  │ │ key gen/    │ │ 13 reports,  │ │ 25 types, │  │
│  │ roles,      │ │ activate/   │ │ CSV/XLSX/PDF │ │ modules,  │  │
│  │ tenant scope│ │ revoke/     │ │ exports      │ │ roles,    │  │
│  │             │ │ extend      │ │              │ │ plans     │  │
│  └─────────────┘ └─────────────┘ └──────────────┘ └───────────┘  │
│  db.js — node:sqlite (zero native dependencies)                  │
└──────────────────────────────┬──────────────────────────────────┘
                               │ SQLite files on disk
┌──────────────────────────────▼──────────────────────────────────┐
│  data/master.db            — Super Admin, plans, companies,     │
│                              licenses, global audit log          │
│  data/tenants/PKC-0001.db  — one file per company (tenant)      │
│  data/tenants/PKC-0002.db  — …                                   │
│  All databases in WAL journal mode, foreign keys ON.             │
└─────────────────────────────────────────────────────────────────┘
```

Key properties of the shipped build:

- **Single process, no separate database server.** Express + `node:sqlite`
  (built into Node 22.5+, no native add-ons to compile). Dependencies are only
  `express`, `jsonwebtoken`, `bcryptjs`, `exceljs`, `pdfkit`
  (see `package.json`).
- **Multi-tenancy is structural, not logical.** Each company gets its own
  SQLite file (`data/tenants/<CompanyId>.db`). A request can only ever open
  the database file of the company named in the JWT — the company id is never
  taken from the request body or query string (`server/auth.js`,
  `tenantScope`). There are no cross-tenant queries anywhere in the code.
- **Stateless auth.** Login returns a JWT (12-hour expiry, signed with
  `JWT_SECRET`). The server keeps no session store; every request is verified
  against the token and the master DB.
- **The backend serves the frontend.** There is no separate frontend server:
  Express serves `public/` as static files and falls back to
  `public/index.html` for any other route (SPA fallback).
- **JSON body limit:** 5 MB (`express.json({ limit: '5mb' })`).

## 2. Local / PC deployment (the normal case)

This is the deployment the product is designed for: the software runs on one
PC (the shop's computer, or the operator's PC that serves several companies),
and users open it in a browser on the same machine or over the local network.

1. Follow `docs/INSTALLATION.md` — either install the Windows `.exe` (once
   packaging exists) or run `npm start` from source.
2. The server listens on **port 8080** on all interfaces (`app.listen(PORT)` —
   no host is specified, so it binds `0.0.0.0`). On the same PC open
   http://localhost:8080. From another PC on the same network, open
   `http://<this-PC's-IP>:8080` (e.g. `http://192.168.1.10:8080`).
3. If other machines on the network need access, allow port 8080 through
   Windows Firewall (inbound rule for the app / port 8080). The shipped build
   does **not** configure the firewall for you.
4. Keep the PC on while the shop needs the software. If the PC restarts, start
   the app again (`npm start`, or launch the desktop app). There is no
   auto-start on boot in the shipped build — if you need it, add a Windows
   Task Scheduler entry that runs `npm start` in the project folder at logon,
   or a shortcut in the Startup folder for the desktop app.

### Where the data lives

Everything is under the project folder's `data/` directory:

| Path | Contents |
|---|---|
| `data/master.db` (+ `-wal`, `-shm`) | Super Admin accounts, plans, companies, licenses, global audit log |
| `data/tenants/<CompanyId>.db` (+ `-wal`, `-shm`) | One file per company: all of that company's business data |

The `data/` folder is created automatically on first start. **Treat `data/` as
the crown jewels** — losing it loses every company. See Section 4 (Backups).

### Ports

| Port | Service | Notes |
|---|---|---|
| **8080** | HTTP (Express) | Default. Override with the `PORT` environment variable. This is the only port the application opens. No HTTPS port — the app speaks plain HTTP. |

### Environment variables

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `8080` | Port the server listens on. |
| `JWT_SECRET` | `pakcrm-erp-secret-change-in-production` | Secret used to sign JWT login tokens (12-hour expiry). **Must be changed** for any real deployment — see Section 5. Changing it invalidates all existing sessions (everyone must log in again). |

There is no `.env` file loader in the shipped build; the code reads
`process.env` directly. Set the variables in the shell/service definition
before starting the server.

## 3. Cloud deployment option

The shipped build is a **single-node SQLite application**. It can be run on a
cloud VM (VPS) exactly like a local PC: install Node.js 22.5+, copy the project,
run `npm install`, set `PORT`/`JWT_SECRET`, and run `npm start` (preferably
under a process manager such as PM2 or a `systemd` service so it restarts on
crash/reboot — neither is bundled with the repo).

### PostgreSQL — read this carefully

> **The shipped build uses SQLite only. There is no PostgreSQL support in the
> code.** `server/db.js` uses `node:sqlite` (`DatabaseSync`) directly, and
> every query in `server/index.js`, `server/license.js`, `server/reports.js`
> and `server/auth.js` is written against that API.
>
> The **schema maps 1:1 to PostgreSQL**: the table and column definitions in
> `docs/DATABASE.md` (and in `server/db.js`) use plain types (`TEXT`,
> `INTEGER`, `REAL`) and standard SQL that PostgreSQL also accepts, and the
> tenant-isolation model (one database/schema per company, plus one master
> database) translates directly. But **moving to PostgreSQL requires swapping
> the database layer** — replacing `node:sqlite` with a PostgreSQL driver,
> converting the synchronous `DatabaseSync` calls to async queries, and
> re-testing every endpoint. That work has **not** been done. Do not promise a
> customer a PostgreSQL deployment of the current build.
>
> Practical guidance: SQLite is the right choice for the intended deployment
> (single PC, tens of companies, each with its own file). Consider PostgreSQL
> only if you need multiple app servers sharing one database, or concurrent
> write loads beyond what a single SQLite file per tenant handles — and budget
> the DB-layer rewrite as a separate project.

### Cloud checklist (if you do deploy to a VPS)

1. Use a reverse proxy (nginx / Caddy) in front of the app — see Section 5.
2. Set a strong `JWT_SECRET` (never the default).
3. Change the Super Admin password (`admin` / `admin`) before exposing the
   server.
4. Open only ports 80/443 on the firewall; keep 8080 reachable only from
   localhost (bind the proxy to it).
5. Back up `data/` off the server on a schedule (Section 4).
6. Run the app as a non-root user, under PM2 or `systemd`, so it survives
   reboots and crashes.

## 4. Backups and restore

### What to back up

Copy the **entire `data/` folder**. That is the whole system:

- `data/master.db` — all companies, plans, licenses, Super Admin accounts.
- `data/tenants/*.db` — every company's business data.

There is no other persistent state. The code, `node_modules`, and `public/`
can be reinstalled/rebuilt; `data/` cannot.

### How to back up (manual — this is the only method in the shipped build)

1. **Stop the server first** (or at least make sure no sale/purchase is being
   recorded at that exact moment). SQLite uses WAL mode, so a file copy taken
   while the server is writing can capture a `-wal` file that is out of sync
   with the main `.db` file. The safe procedure is:
   - stop the app (`Ctrl+C`, or close the desktop app),
   - copy the whole `data/` folder to the backup location (USB drive, external
     disk, cloud folder),
   - start the app again.
2. Alternatively, copy `data/` while the server is running **only if you copy
   the `.db`, `.db-wal` and `.db-shm` files together and immediately verify the
   copy opens** — a cleaner approach is the SQLite backup API
   (`sqlite3 data/master.db ".backup backup/master.db"`), if the `sqlite3`
   command-line tool is installed. That produces a consistent copy without
   stopping the server.
3. Keep more than one backup generation (e.g. daily copies for the last 7
   days, weekly copies for the last month). Name folders by date, e.g.
   `backup-2026-12-01/`.
4. Store at least one copy **off the PC** (USB stick kept elsewhere, or a
   cloud drive). A backup on the same disk does not survive disk failure,
   theft, or ransomware.

### Restore

1. Stop the server.
2. Replace the `data/` folder with the backup copy (or copy the individual
   `.db` files back — always copy the matching `-wal`/`-shm` files with them,
   or delete the stale `-wal`/`-shm` files and let SQLite recreate them; if in
   doubt, restore the whole folder as one unit).
3. Start the server. Verify: log in as Super Admin, check the company list
   and one company's dashboard.
4. **Per-company restore is possible:** a single tenant file
   (`data/tenants/PKC-0007.db`) can be restored on its own without touching
   other companies — but the matching company row must still exist in
   `master.db` (company id, license status, enabled modules all live there).
   If you restore a tenant file from an older backup, its data will be as of
   that backup; the master record is not affected.

### Backup — what does NOT exist (roadmap)

- **Encrypted backups:** not implemented. Backup files are plain SQLite files;
  anyone who gets a copy can read the data. If backups leave the premises,
  encrypt them yourself (e.g. a password-protected ZIP, VeraCrypt container,
  or your cloud drive's encryption) — the app does not do it for you.
- **Automatic / scheduled / in-app backups:** not implemented. There is no
  backup button in the Super Admin console and no scheduled job. Backups are
  a manual file copy (or an external script / Windows Task Scheduler job you
  set up yourself).
- **Point-in-time recovery:** not implemented beyond "restore the last good
  copy of `data/`".

## 5. Security notes

Read this section before putting the system in front of real users.

1. **Change the Super Admin password.** The default is `admin` / `admin`
   (documented in this guide and in the server startup log). Change it in
   Super Admin → Settings → Change Admin Credentials on first run. There is
   no password-reset feature — losing it requires direct database access to fix.
2. **Change `JWT_SECRET`.** The default
   (`pakcrm-erp-secret-change-in-production`) is in the source code. Anyone
   who knows it can forge a valid login token for any user, including Super
   Admin. Set a long random value via the environment before first real use.
3. **HTTPS via reverse proxy for any network/cloud deployment.** The app
   itself serves **plain HTTP only** — there is no TLS code in the server.
   Login passwords and JWT tokens travel in clear text on the wire. On a
   single trusted PC this is acceptable; on a LAN it is a risk; on the
   internet it is **not acceptable**. For any deployment beyond one PC, put
   nginx/Caddy/Apache in front of it, terminate TLS there, and forward to
   `http://127.0.0.1:8080`. Example (nginx):
   ```nginx
   server {
     listen 443 ssl;
     server_name crm.example.com;
     ssl_certificate     /etc/letsencrypt/live/crm.example.com/fullchain.pem;
     ssl_certificate_key /etc/letsencrypt/live/crm.example.com/privkey.pem;
     location / {
       proxy_pass http://127.0.0.1:8080;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $remote_addr;
     }
   }
   ```
   (The app does not read `X-Forwarded-*` headers for anything, so the proxy
   is purely transport — no app change is needed.)
4. **Passwords are hashed.** User and Super Admin passwords are stored as
   bcrypt hashes (10 rounds); plain-text passwords are never stored. Minimum
   password length enforced by the server is **4 characters** — that is weak;
   train users to pick long passwords, and note that the 4-character minimum
   is a code fact, not a recommendation.
5. **Sessions last 12 hours.** JWTs expire after 12 hours (`JWT_EXPIRES =
   '12h'`); there is no refresh token and no "remember me". Users log in again
   after expiry. There is also **no server-side logout / token revocation** —
   a stolen token stays valid until it expires. Keep `JWT_SECRET` secret and
   rotate it (which logs everyone out) if you suspect compromise.
6. **Tenant isolation is enforced server-side.** Every tenant request opens
   only the database file of the company in the JWT; the company id is never
   taken from client input. Super Admin routes are guarded by
   `requireSuperAdmin` (role `super_admin` in the token). Client attempts to
   change protected settings are rejected with 403 — see the Governing Rule in
   `docs/USER_MANUAL.md`.
7. **What the shipped build does NOT have** (do not rely on these):
   - No rate limiting / brute-force protection on login endpoints.
   - No CORS configuration (the frontend is served same-origin, so none is
     needed for the shipped setup; if you host the frontend elsewhere you
     must add CORS yourself).
   - No security headers middleware (no Helmet).
   - No audit of *failed* logins (the audit log records successful admin
     actions; see `docs/DATABASE.md`).
   - No per-device or per-session limits, and no concurrent-session control.
   - No input sanitisation beyond parameterised queries (SQL injection is
     prevented by parameterised statements throughout; the generic CRUD
     entity/table names come from a fixed server-side whitelist, never from
     the client).
8. **File-system access.** The server process needs read/write access to the
   `data/` folder. Run it as a normal user account, not as Administrator/root,
   and do not share the `data/` folder on the network.
9. **Keep Node.js and dependencies updated.** The repo pins `express@^5.3.0`,
   `jsonwebtoken@^9.0.3`, `bcryptjs@^3.0.3`, `exceljs@^4.4.0`,
   `pdfkit@^0.21.0`. Run `npm audit` periodically and update on a schedule.

## 6. Scaling notes

- **One server, many companies:** the design scales by adding tenant files, not
  by adding servers. Each company is a separate SQLite file, so one company's
  heavy usage does not lock another company's database (SQLite locks are
  per-file). The master DB is small and lightly written.
- **Practical limits (observed from the design, not load-tested):** suitable
  for a single PC / small VPS serving tens of companies with normal shop
  volumes (hundreds of sales per day per company). The dashboard and reports
  run aggregate queries over the tenant file on each request; very large
  histories (hundreds of thousands of sales) will slow report pages down —
  there are no summary/cache tables.
- **If you outgrow one machine:** the honest path is the PostgreSQL migration
  described in Section 3 (a DB-layer rewrite), not clustering SQLite.
  Alternatively, split companies across two app instances, each with its own
  `data/` folder — but then a company lives on exactly one instance, and
  Super Admin would need to know which one (the code has no cross-instance
  routing).

## 7. Not yet implemented / roadmap

- **PostgreSQL support** — SQLite only in the shipped build; migration needs
  a DB-layer swap (Section 3).
- **Encrypted backups, automatic/scheduled backups, in-app backup & restore.**
- **HTTPS built into the app** — TLS is the reverse proxy's job.
- **Auto-start on boot / Windows service / PM2 / systemd unit** — not bundled.
- **Rate limiting, brute-force protection, login-attempt auditing,
  per-device/session limits, token revocation / server-side logout.**
- **Multi-server / clustered deployment.**
- **`.env` file support** — environment variables only.
