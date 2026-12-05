# Agrawal Traders — PHP + MySQL Version

This folder contains a standalone, zero-dependency **PHP 8+ & MySQL** version of the Agrawal Traders website so you can host it on **XAMPP**, **cPanel**, **Hostinger**, or any standard LAMP/LEMP server with full MySQL database persistence.

## Setup Instructions

1. **Import the MySQL Database**:
   - Open **phpMyAdmin** (or MySQL CLI).
   - Import `database/mysql_schema_and_seed.sql`.
   - This creates the `agrawal_traders` database, all tables (`categories`, `brands`, `brand_categories`, `units`, `products`, `product_variants`, `enquiries`, `enquiry_items`, `admin_users`), and seeds sample products & categories.

2. **Configure Database & Shop Details**:
   - Open `config/config.php`.
   - Update `SHOP_ADDRESS`, `SHOP_PHONE`, `SHOP_WHATSAPP`, `SHOP_GST`, and your MySQL credentials (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`).

3. **Run Locally (XAMPP) or Upload to Hosting**:
   - Copy the entire `php-version/` folder into `C:\xampp\htdocs\agrawal-traders\` (or `public_html/` on cPanel).
   - Visit `http://localhost/agrawal-traders/` in your browser.

4. **Admin Panel Login**:
   - Visit `/admin/login.php`
   - Default email: `admin@agrawaltraders.com`
   - Default password: `password` *(change this in `admin_users` after first login!)*
