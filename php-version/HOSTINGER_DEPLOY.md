# Hostinger Deployment Guide — Agrawal Traders (PHP + MySQL)

This guide walks you through deploying the complete **Catalogue + Billing & Inventory** system (`php-version/`) on **Hostinger Shared / Business Hosting**.

## 1. Create MySQL Database on Hostinger
1. Log in to **Hostinger hPanel** → **Databases** → **Management**.
2. Create a new MySQL database (e.g. `u123456_agrawal`), username, and strong password.
3. Open **phpMyAdmin** for that database:
   - First import `database/mysql_schema_and_seed.sql`.
   - Next import `database/migrations_billing_inventory.sql`.
   *(Tip: If your Hostinger DB name differs from `agrawal_traders`, remove or update the `CREATE DATABASE` / `USE` lines at the top of the `.sql` files before importing.)*

## 2. Upload Files (File Manager or Git Deploy)
- **Option A (File Manager / FTP)**: Zip the contents of `php-version/` and extract into `public_html/` on Hostinger.
- **Option B (Hostinger Git)**: Connect `https://github.com/Sakshitiwari-24/agrawal-traders` in hPanel → **Git**, and set the document root or deploy script to serve `php-version/`.

## 3. Configure `.env` (Never Commit Secrets)
1. In `public_html/`, copy `.env.example` to `.env`.
2. Fill in your Hostinger MySQL details:
   ```env
   DB_HOST=localhost
   DB_NAME=u123456_agrawal
   DB_USER=u123456_admin
   DB_PASS=your_strong_password
   APP_ENV=production
   APP_URL=https://yourdomain.com
   SESSION_TIMEOUT_MINUTES=60
   ```
3. Ensure `.htaccess` or Hostinger permissions block direct HTTP access to `.env` (add `RedirectMatch 403 /\.env` in `.htaccess`).

## 4. Enable SSL (HTTPS)
1. In hPanel → **Security → SSL**, install the free **Let's Encrypt SSL** certificate for your domain.
2. Enable **Force HTTPS** so all POS & Admin logins are encrypted.

## 5. Automated Backups (Cron Job)
1. Use Hostinger's built-in **Daily/Weekly Backups** in hPanel → **Files → Backups**.
2. Or set a Cron Job in hPanel → **Advanced → Cron Jobs** (daily at 2:00 AM):
   ```bash
   mysqldump -u u123456_admin -p'your_strong_password' u123456_agrawal > /home/u123456/backups/agrawal-$(date +\%F).sql
   ```
3. You can also download a 1-click SQL backup anytime from **Admin → Settings → Download Full SQL Backup**.

## 6. First Login & Password Change
- **Public Catalogue**: `https://yourdomain.com/`
- **POS & Admin Login**: `https://yourdomain.com/admin/login.php`
  - Owner: `admin@agrawaltraders.com` / `password`
  - Cashier: `cashier@agrawaltraders.com` / `password`
- Immediately create your own Owner account in **Admin → Staff** and disable the default password!
