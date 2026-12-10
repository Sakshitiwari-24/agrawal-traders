# Agrawal Traders — Catalogue, Billing & Inventory System (PHP + MySQL)

A complete, Hostinger-ready **Hardware & Sanitaryware Store** platform featuring:
- **Public View-Only Catalogue** (`index.php`, `catalogue.php`, `product.php`, `tile-calculator.php`, `enquiry-cart.php`, `contact.php`)
- **Role-Based Auth** (`admin/login.php`, `admin/users.php` — `owner` full access vs `staff` POS cashier)
- **Inventory & Stock Ledger** (`admin/items.php`, `admin/stock_ledger.php`)
- **POS Billing, A4 & 80mm Thermal Invoices, Returns** (`admin/pos.php`, `admin/invoice_print.php`, `admin/invoices.php`)
- **Customers (Udhaar) & Suppliers (Purchases)** (`admin/customers.php`, `admin/suppliers.php`)
- **Owner Dashboard & Exportable Reports** (`admin/index.php`, `admin/reports.php`)
- **Settings & 1-Click SQL Backup** (`admin/settings.php`)

## Quick Local Setup (XAMPP)
1. Copy `php-version/` into `C:\xampp\htdocs\agrawal-traders\`.
2. Copy `.env.example` to `.env` and configure `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`.
3. Open **phpMyAdmin** and import:
   - `database/mysql_schema_and_seed.sql`
   - `database/migrations_billing_inventory.sql`
4. Open `http://localhost/agrawal-traders/` (Public Store) or `http://localhost/agrawal-traders/admin/login.php` (Admin/POS).

## Hostinger Deployment
See [HOSTINGER_DEPLOY.md](HOSTINGER_DEPLOY.md) for step-by-step instructions on MySQL, `.env`, SSL, and cron backups.
