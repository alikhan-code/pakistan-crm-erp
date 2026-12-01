# Pakistan CRM & ERP — Web Par Deploy Karein (Free Oracle Cloud VPS)

> **Roman Urdu + English guide.** Is guide se aapka ERP browser mein chalega — clients ko
> koi `.exe` install nahi karna padega, sirf ek link kholna hai.
> Cost: **Rs 0 / lifetime free** (Oracle Cloud Always Free). Koi deploy nahi hoga jab tak
> aap khud Oracle account na banayein — yahan sirf tayyari hai, ek command mein deploy.

---

## Kya chahiye (What you need)

| Cheez | Detail |
|---|---|
| Email | Oracle account ke liye |
| Debit/Credit card | Sirf **verification** ke liye — **paise nahi katte** jab tak aap khud upgrade na karein |
| Phone | SMS verification ke liye |
| Ye folder | `pakistan-crm-erp` (poora folder, `web-deploy` samet) |

---

## Step 1 — Oracle Cloud FREE account banayein (Signup)

1. Browser mein kholein: **https://www.oracle.com/cloud/free**
   (ya Google mein likhein: "Oracle Cloud Free Tier")
2. **"Start for free"** par click karein.
3. Email + password dein, phir apna naam, country (**Pakistan**), phone number dein.
4. **Card details** dein — ye sirf verify karne ke liye hai. Oracle khud kehta hai:
   *"Your credit card will not be charged unless you upgrade your account."*
   Matlab **free account par kabhi charge nahi hoga.**
5. Phone par aaye **SMS code** se verify karein.
6. Home region chunein — **Mumbai (India)** behtareen hai (Pakistan ke sab se qareeb = fast).
   ⚠️ Home region baad mein **change nahi hoti** — dhyaan se chunein.
7. Account ban gaya! Kabhi kabhi Ampere server ke liye **1–7 din waitlist** hoti hai —
   agar "out of capacity" aaye to doosre din phir try karein, ya pehle AMD wali chhoti
   VM bana lein (neeche dekhein).

## Step 2 — Free VM (server) banayein

Oracle Console (cloud.oracle.com) mein:

1. **Compute → Instances → Create Instance**.
2. **Name:** `pakcrm-server` (koi bhi naam).
3. **Image:** **Ubuntu 24.04** (Canonical Ubuntu 24.04).
4. **Shape:** **VM.Standard.A1.Flex (Ampere ARM)** → set karein **2 OCPU, 12 GB RAM**.
   Ye Always Free limit ke andar hai (1,500 OCPU-hours + 9,000 GB-hours/month).
   - Agar Ampere "out of capacity" ho to: **VM.Standard.E2.1.Micro (AMD)** lein
     (1/8 OCPU, 1 GB RAM — ERP chhota app hai, chal jayega, lekin slow hoga).
5. **SSH key:** "Generate a key pair" chunein — private key file (.key) **download karke
   mehfooz jagah rakhein**. Is ke baghair server mein login nahi hoga!
6. **Boot volume:** 50 GB (free limit 200 GB ke andar hai).
7. **Networking → Firewall:** ye **zaruri** hai — ports kholein:
   - **22** (SSH — apne PC se server mein jaane ke liye)
   - **80** (HTTP)
   - **443** (HTTPS)
   Oracle mein ye "Security List" ke ingress rules mein add karte hain (source `0.0.0.0/0`).
   Ubuntu ki apni firewall (ufw) bhi hai — deploy script usay khud handle nahi karti,
   is liye VM banane ke baad SSH mein ja kar ek dafa ye chalayein:
   `sudo ufw allow 22,80,443/tcp && sudo ufw --force enable`
8. **Create** dabayein. 1–2 minute mein VM **Running** ho jayegi.
9. Instance page par **Public IP** note kar lein (jaise `152.70.12.34`).

## Step 3 — Files VM par copy karein

Apne PC se (jahan ye folder hai):

**Option A — scp (terminal):**
```bash
scp -i <aapki-ssh-key.key> -r ~/workspace/pakistan-crm-erp ubuntu@<VM-PUBLIC-IP>:~/
```

**Option B — FileZilla (aasaan):**
- Host: `sftp://<VM-PUBLIC-IP>`, User: `ubuntu`, Key file: aapki `.key` file.
- Poora `pakistan-crm-erp` folder upload kar dein.

> Sirf `web-deploy` folder kaafi **nahi** — Dockerfile ko `server/`, `public/`,
> `package.json` aur `package-lock.json` bhi chahiye, is liye **poora folder** copy karein.

## Step 4 — Deploy karein (ek command)

VM mein SSH karein:
```bash
ssh -i <aapki-ssh-key.key> ubuntu@<VM-PUBLIC-IP>
```

Phir:
```bash
cd ~/pakistan-crm-erp/web-deploy
sudo bash deploy.sh
```

Script khud ye sab karegi (dobara chalana bhi safe hai — **idempotent**):
1. Docker + Docker Compose install karegi (agar pehle se hai to skip).
2. App files ko `/opt/pakcrm` mein copy karegi (data ko haath nahi lagayegi).
3. Aapki VM ki public IP se **free address** banayegi: `<IP>.sslip.io`
   (jaise `152.70.12.34.sslip.io` — domain khareedne ki zarurat nahi).
4. App + Caddy start karegi, aur 60 second tak wait karke batayegi ke app live hai.

## Step 5 — Browser mein kholein (How to open)

```
https://<VM-PUBLIC-IP>.sslip.io
```

Pehli dafa khulne mein **30–60 second** lag sakte hain (Caddy free HTTPS certificate
bana raha hota hai — Let's Encrypt). Us ke baad hamesha `https://` (lock wala) khulega.

Agar apna domain hai (jaise `crm.myshop.pk`):
1. Domain ke DNS mein **A-record** banayein → VM ki public IP.
2. VM par: `echo "DOMAIN=crm.myshop.pk" > /opt/pakcrm/web-deploy/.env`
3. Phir dobara: `cd /opt/pakcrm/web-deploy && sudo bash deploy.sh`

---

## ⚠️ Step 6 — PEHLA KAAM: Super Admin password badlein (MANDATORY!)

Ye **public server** hai — internet par koi bhi aapka link khol sakta hai. Is liye
deploy hote hi **foran** ye karein:

1. Link kholein → **Login: `admin` / `admin`**
2. **Super Admin → Settings → Change Admin Credentials**
3. Mazboot naya password lagayein (kabhi `admin` wapas na rakhein!)

Us ke baad:
- **Super Admin → Companies** mein apni company register karein.
- **Super Admin → Licenses** mein us company ke liye license key banayein
  (plan + duration — 3/6/12 months ya **Lifetime**).
- Clients ko sirf **link + unki company login + license key** dein.

## Clients kaise use karenge (How clients use it)

1. Client browser mein link khole: `https://<aapka-domain>`
2. Apni **company account** se login kare (Super Admin ne banaya hoga).
3. Pehli dafa **license key paste** kare (Activate License screen).
4. Bas! Dashboard, POS sale, stock, customers, reports — sab browser mein.
   Koi install nahi, koi Node.js / npm nahi.

---

## Backup — data kaise mehfooz rakhein

Saara data (companies, licenses, sales, stock) Docker volume **`pakcrm-data`** mein hai.
Haftay mein ek dafa backup lein:

```bash
cd /opt/pakcrm/web-deploy
sudo docker run --rm -v pakcrm-data:/data -v $PWD:/backup alpine \
  tar czf /backup/pakcrm-backup-$(date +%F).tar.gz -C /data .
```

Ye file (`pakcrm-backup-YYYY-MM-DD.tar.gz`) apne PC par download karke rakh lein.
Wapas restore karna ho to:
```bash
sudo docker run --rm -v pakcrm-data:/data -v $PWD:/backup alpine \
  tar xzf /backup/pakcrm-backup-<DATE>.tar.gz -C /data
```

## ⚠️ Oracle idle-reclaim warning (zaruri)

Oracle ka rule: agar aapka server **lagatar 7 din tak bilkul idle** rahe
(CPU + network + memory teeno 20% se neeche), to Oracle usay **wapas le sakta hai**
(reclaim). Is se bachne ke liye:
- Server ko **regular use** mein rakhein — jab clients rozana login karein aur sale
  karein to idle nahi hota.
- Agar koi client abhi nahi hai to hafte mein 2–3 dafa khud login karke dashboard
  kholein — thodi si activity hi kaafi hai.
- **Backup hamesha apne paas rakhein** (upar dekhein) — agar server reclaim bhi ho
  jaye to naya free VM bana kar backup restore kar lein, data nahi jayega.

## Technical notes (developers ke liye)

- **Server 127.0.0.1 par bind hota hai** (`server/index.js` line ~806) — ye jaan-boojh
  kar hai: app seedha internet par nahi khulta. **Caddy usi VM par** forward karta
  hai, is liye code mein kuch change karne ki zarurat nahi.
- **Docker mein masla:** Caddy alag container se `app:8080` par nahi pahunch sakta,
  kyunke app sirf apne container ke `127.0.0.1` par sun raha hai. Is liye
  `docker-compose.yml` mein Caddy **`network_mode: "service:app"`** use karta hai —
  Caddy app container ka network share karta hai, to `reverse_proxy 127.0.0.1:8080`
  kaam karta hai. Ports 80/443 app service par publish hote hain; **port 8080 kabhi
  internet par expose nahi hota.**
- **Env vars:** server `PORT` (default 8080) aur `PAKCRM_DATA_DIR` (default `../data`)
  parhta hai — compose file dono set karti hai (`PORT=8080`, `PAKCRM_DATA_DIR=/app/data`).
- **ARM:** Oracle Ampere ARM (aarch64) hai — server pure Node.js hai (`node:sqlite`
  Node ka built-in hai, koi native module nahi), is liye ARM par bilkul theek chalta hai.
- **Update karna:** nayi app files copy karein, phir `sudo bash deploy.sh` dobara
  chalayein — data volume mehfooz rehta hai.
- **Logs dekhna:** `cd /opt/pakcrm/web-deploy && sudo docker compose logs -f app`
- **Band karna:** `sudo docker compose down` (data **delete nahi** hota).

## Kharcha (Cost summary)

| Cheez | Price |
|---|---|
| Oracle VM (Always Free) | **Rs 0 / month, lifetime** |
| Domain (sslip.io) | **Rs 0** |
| Apna domain (optional) | ~Rs 2,800 / saal |
| HTTPS certificate | **Rs 0** (Let's Encrypt, Caddy auto) |
