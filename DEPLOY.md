# Deployment Guide — Agrawal Traders POS & Inventory (Ubuntu VPS)

Beginner-friendly, step-by-step instructions to deploy this Next.js + PostgreSQL app on a fresh Ubuntu 22.04 or 24.04 VPS using Node.js 20 LTS, PostgreSQL 16, PM2, Nginx, and Let's Encrypt SSL.

Replace these placeholders throughout the guide:
- `shopname.in` — your customer-facing domain
- `admin.shopname.in` — your admin & POS subdomain
- `<YOUR_VPS_IP>` — public IPv4 address of your VPS
- `<STRONG_DB_PASSWORD>` — strong random password for PostgreSQL

---

## 1. Local Docker Development (Optional, On Your Own PC)

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Open `http://localhost:3000`. Default development logins:
- Admin: `admin@shop.com` / `admin123`
- Cashier: `cashier@shop.com` / `cashier123`
- Customer: `customer@shop.com` / `customer123`

---

## 2. Domain DNS Setup (Before Server SSL)

In your domain registrar DNS panel, add these **A** records pointing to `<YOUR_VPS_IP>`:
- `@` (`shopname.in`) -> `<YOUR_VPS_IP>`
- `www` (`www.shopname.in`) -> `<YOUR_VPS_IP>`
- `admin` (`admin.shopname.in`) -> `<YOUR_VPS_IP>`

---

## 3. Initial Server Setup, SSH Keys, Firewall & Fail2ban

Log in to your new VPS as `root`:

```bash
ssh root@<YOUR_VPS_IP>
apt update && apt upgrade -y
```

Create a non-root user (`deploy`) with sudo privileges:

```bash
adduser deploy
usermod -aG sudo deploy
```

From **your local PC** (in a new terminal), copy your SSH public key so you can log in without a password:

```bash
# If you do not have an SSH key yet on your local PC, generate one first:
# ssh-keygen -t ed25519 -C "agrawal-vps"
ssh-copy-id deploy@<YOUR_VPS_IP>
```

Test logging in as `deploy`:

```bash
ssh deploy@<YOUR_VPS_IP>
```

Once `ssh deploy@<YOUR_VPS_IP>` works with your key, harden SSH on the server:

```bash
sudo nano /etc/ssh/sshd_config
```

Set these lines in `/etc/ssh/sshd_config`:

```text
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
```

Test and reload SSH:

```bash
sudo sshd -t && sudo systemctl reload ssh
```

---

## 4. Install Node.js 20 LTS, PM2, PostgreSQL 16 & Nginx

```bash
# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git build-essential

# Install PM2 globally
sudo npm install -g pm2

# Install PostgreSQL, Nginx, and Certbot
sudo apt install -y postgresql postgresql-contrib nginx certbot python3-certbot-nginx
```

Verify versions:

```bash
node -v
psql --version
nginx -v
```

---

## 5. Create PostgreSQL User and Database

```bash
sudo -u postgres psql
```

Inside the `psql` prompt, run (replace `<STRONG_DB_PASSWORD>`):

```sql
CREATE USER agrawal_user WITH PASSWORD '<STRONG_DB_PASSWORD>';
CREATE DATABASE agrawal_pos OWNER agrawal_user;
GRANT ALL PRIVILEGES ON DATABASE agrawal_pos TO agrawal_user;
\q
```

---

## 6. Deploy Application Code & Configure `.env`

```bash
sudo mkdir -p /var/www/agrawal-traders /var/log/agrawal-traders /var/backups/agrawal-traders
sudo chown -R deploy:deploy /var/www/agrawal-traders /var/log/agrawal-traders /var/backups/agrawal-traders

git clone <YOUR_GITHUB_REPO_URL> /var/www/agrawal-traders
cd /var/www/agrawal-traders
```

Create `.env` from the production template and generate a 32-byte NextAuth secret:

```bash
cp .env.production.example .env
openssl rand -base64 32
nano .env
```

Set every variable in `.env`:
- `DATABASE_URL="postgresql://agrawal_user:<STRONG_DB_PASSWORD>@127.0.0.1:5432/agrawal_pos?schema=public"`
- `NEXTAUTH_SECRET="<PASTE_OPENSSL_OUTPUT>"`
- `NEXTAUTH_URL="https://admin.shopname.in"`
- `SECURE_COOKIES="true"`
- `ADMIN_INITIAL_EMAIL="owner@shopname.in"`
- `ADMIN_INITIAL_PASSWORD="<STRONG_TEMP_PASSWORD_NOT_admin123>"`
- `SEED_DEMO_DATA="false"`
- `NODE_ENV="production"`

Lock down `.env` file permissions:

```bash
chmod 600 .env
```

---

## 7. Run Migrations, Initial Seed & Production Build

Run the production build script (installs packages, runs `prisma generate`, runs `prisma migrate deploy`, and runs `npm run build`):

```bash
cd /var/www/agrawal-traders
chmod +x scripts/build-prod.sh deploy/scripts/*.sh
bash scripts/build-prod.sh
```

Run the production seed **once** (sets up shop defaults, categories, brands, and your initial admin account with `mustChangePassword = true`):

```bash
npx prisma db seed
```

> **Note:** On your very first admin login, the app will automatically redirect you to `/change-password` and force you to set a new personal password.

---

## 8. Configure Firewall & Fail2ban

```bash
cd /var/www/agrawal-traders
sudo bash deploy/scripts/setup-firewall.sh
```

This opens **only ports 22, 80, and 443** and protects SSH with `fail2ban`.

---

## 9. Start the App with PM2

```bash
cd /var/www/agrawal-traders
pm2 start ecosystem.config.cjs
pm2 save
```

Configure PM2 to auto-start on server reboot (run the command printed by `pm2 startup`):

```bash
pm2 startup systemd
```

Verify the app is listening locally and healthy:

```bash
curl -i http://127.0.0.1:3000/api/health
```

Expected response: HTTP `200` with `"status":"ok"` and `"database":"connected"`.

---

## 10. Configure Nginx & Let's Encrypt SSL

Step 10a — Prepare certbot challenge directory and obtain SSL certificates **before** enabling the HTTPS Nginx vhost (or temporarily stop Nginx for standalone issuance):

```bash
sudo mkdir -p /var/www/certbot
sudo systemctl stop nginx
sudo certbot certonly --standalone -d shopname.in -d www.shopname.in
sudo certbot certonly --standalone -d admin.shopname.in
```

Step 10b — Copy the Nginx config, replace `shopname.in` with your actual domain, enable the site, and start Nginx:

```bash
sudo cp /var/www/agrawal-traders/deploy/nginx/agrawal-traders.conf /etc/nginx/sites-available/agrawal-traders.conf
sudo nano /etc/nginx/sites-available/agrawal-traders.conf
# (Replace all occurrences of shopname.in with your real domain)

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -s /etc/nginx/sites-available/agrawal-traders.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl start nginx
```

Verify auto-renewal works:

```bash
sudo certbot renew --dry-run
```

Verify HTTPS and `/api/health` from your browser or terminal:

```bash
curl -i https://admin.shopname.in/api/health
```

---

## 11. Daily PostgreSQL Backups & Weekly Off-Server Download

Test the backup script manually first:

```bash
bash /var/www/agrawal-traders/deploy/scripts/backup-pg.sh
ls -lh /var/backups/agrawal-traders
```

Schedule daily 2:00 AM backups (14-day retention):

```bash
crontab -e
```

Add this line:

```cron
0 1 * * * cd /var/www/agrawal-traders && npx tsx scripts/expire-rewards.ts >> /var/log/agrawal-traders/rewards-expiry.log 2>&1
0 2 * * * /var/www/agrawal-traders/deploy/scripts/backup-pg.sh >> /var/log/agrawal-traders/backup.log 2>&1
```

> Alternatively, you can trigger point expiry via HTTPS using `CRON_SECRET`:
> `curl -X POST https://admin.shopname.in/api/rewards/expire -H "x-cron-secret: <YOUR_CRON_SECRET>"`

### Download a Weekly Copy Off the Server (Important!)

Run this from **your own PC/laptop** once a week (or schedule it locally) so your backups survive even if the VPS fails:

```bash
# On macOS / Linux / Git Bash:
mkdir -p ~/agrawal-backups
rsync -avz -e ssh deploy@<YOUR_VPS_IP>:/var/backups/agrawal-traders/ ~/agrawal-backups/

# Or on Windows PowerShell:
New-Item -ItemType Directory -Force -Path "$HOME\agrawal-backups"
scp "deploy@<YOUR_VPS_IP>:/var/backups/agrawal-traders/*.dump" "$HOME\agrawal-backups\"
```

---

## 12. Updating the App Later

Whenever you push new changes to GitHub:

```bash
ssh deploy@<YOUR_VPS_IP>
cd /var/www/agrawal-traders
git pull origin main
npx prisma migrate deploy
bash scripts/build-prod.sh
pm2 reload ecosystem.config.cjs --update-env
curl -s https://admin.shopname.in/api/health
```

---

## 13. Restoring From a Backup

```bash
ssh deploy@<YOUR_VPS_IP>
cd /var/www/agrawal-traders
ls -lh /var/backups/agrawal-traders
bash deploy/scripts/restore-pg.sh /var/backups/agrawal-traders/agrawal_pos_YYYYMMDD_HHMMSS.dump
```

If restoring from a copy saved on your local PC, upload it first with `scp`:

```bash
scp "$HOME\agrawal-backups\agrawal_pos_YYYYMMDD_HHMMSS.dump" deploy@<YOUR_VPS_IP>:/tmp/
ssh deploy@<YOUR_VPS_IP> "cd /var/www/agrawal-traders && bash deploy/scripts/restore-pg.sh /tmp/agrawal_pos_YYYYMMDD_HHMMSS.dump"
```
