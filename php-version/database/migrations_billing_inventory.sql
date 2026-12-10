-- =============================================================================
-- Agrawal Traders - Billing & Inventory Management Migration (MySQL 8 / MariaDB)
-- Run this AFTER mysql_schema_and_seed.sql
-- =============================================================================

USE `agrawal_traders`;

-- 1. Shop & Invoice Settings
CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `shop_name` VARCHAR(150) NOT NULL DEFAULT 'Agrawal Traders',
  `address` VARCHAR(300) NOT NULL DEFAULT '[ADDRESS]',
  `phone` VARCHAR(40) NOT NULL DEFAULT '[NUMBER]',
  `whatsapp_number` VARCHAR(30) NOT NULL DEFAULT '919999999999',
  `email` VARCHAR(150) DEFAULT 'info@agrawaltraders.com',
  `timings` VARCHAR(150) NOT NULL DEFAULT 'Mon-Sat 9:00 AM - 8:00 PM',
  `gst_no` VARCHAR(40) DEFAULT '[GST NO.]',
  `logo_url` VARCHAR(255) DEFAULT '',
  `invoice_prefix` VARCHAR(20) NOT NULL DEFAULT 'AT',
  `next_invoice_number` INT UNSIGNED NOT NULL DEFAULT 1,
  `invoice_footer` TEXT NULL,
  `gst_mode` ENUM('exclusive', 'inclusive') NOT NULL DEFAULT 'exclusive',
  `allow_negative_stock` TINYINT(1) NOT NULL DEFAULT 0,
  `global_price_mode` ENUM('show', 'ask') NOT NULL DEFAULT 'ask',
  `price_disclaimer` VARCHAR(255) DEFAULT 'Prices may change, confirm before ordering.',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO `settings` (`id`, `shop_name`, `invoice_footer`) VALUES
(1, 'Agrawal Traders', 'Goods once sold will be exchanged within 7 days with original bill. Subject to local jurisdiction.');

-- 2. Admin Users Enhancements (active flag + full_name)
ALTER TABLE `admin_users`
  ADD COLUMN IF NOT EXISTS `full_name` VARCHAR(120) NOT NULL DEFAULT 'Owner' AFTER `email`,
  ADD COLUMN IF NOT EXISTS `is_active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `role`;

-- Sample Staff/Cashier account: cashier@agrawaltraders.com / password
INSERT IGNORE INTO `admin_users` (`email`, `full_name`, `password_hash`, `role`, `is_active`) VALUES
('cashier@agrawaltraders.com', 'Counter Cashier', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'staff', 1);

-- 3. Suppliers
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `gst_no` VARCHAR(40) NULL,
  `address` VARCHAR(300) NULL,
  `payable_balance` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO `suppliers` (`id`, `name`, `phone`, `gst_no`, `address`) VALUES
(1, 'Astral & Ashirvad Distributors', '9811001122', '07AABCA1234F1Z5', 'Industrial Area Phase 2'),
(2, 'Kajaria & Somany Tile Depot', '9811003344', '07AABCK5678G1Z2', 'Marble & Tile Market'),
(3, 'Jaquar & Hindware Agency', '9811005566', '07AABCJ9012H1Z8', 'Main Hardware Bazaar');

-- 4. Extend Products for Billing & Inventory
ALTER TABLE `products`
  ADD COLUMN IF NOT EXISTS `barcode` VARCHAR(80) NULL AFTER `sku`,
  ADD COLUMN IF NOT EXISTS `purchase_price` DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER `mrp`,
  ADD COLUMN IF NOT EXISTS `gst_percent` DECIMAL(5,2) NOT NULL DEFAULT 18.00 AFTER `selling_price`,
  ADD COLUMN IF NOT EXISTS `stock_qty` DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER `in_stock`,
  ADD COLUMN IF NOT EXISTS `min_stock_level` DECIMAL(10,2) NOT NULL DEFAULT 5.00 AFTER `stock_qty`,
  ADD COLUMN IF NOT EXISTS `default_supplier_id` INT UNSIGNED NULL AFTER `min_stock_level`;

CREATE INDEX IF NOT EXISTS `idx_products_barcode` ON `products` (`barcode`);

-- Seed realistic stock & purchase prices on existing seeded products
UPDATE `products`
SET
  `purchase_price` = ROUND(COALESCE(`selling_price`, 100) * 0.78, 2),
  `stock_qty` = CASE WHEN `in_stock` = 1 THEN 25.00 ELSE 0.00 END,
  `min_stock_level` = 5.00,
  `gst_percent` = 18.00,
  `barcode` = CONCAT('890', LPAD(`id`, 7, '0'))
WHERE `stock_qty` = 0 AND `purchase_price` = 0;

-- 5. Stock Movement Ledger
CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT UNSIGNED NOT NULL,
  `type` ENUM('in', 'out', 'adjustment', 'return') NOT NULL,
  `qty_change` DECIMAL(10,2) NOT NULL,
  `balance_after` DECIMAL(10,2) NOT NULL,
  `reference_type` VARCHAR(40) NULL,
  `reference_id` INT UNSIGNED NULL,
  `reason` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_sm_prod` (`product_id`, `created_at`),
  CONSTRAINT `fk_sm_prod` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Customers & Udhaar (Credit)
CREATE TABLE IF NOT EXISTS `customers` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(30) NOT NULL UNIQUE,
  `address` VARCHAR(300) NULL,
  `gst_no` VARCHAR(40) NULL,
  `outstanding_balance` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO `customers` (`id`, `name`, `phone`, `address`, `outstanding_balance`) VALUES
(1, 'Walk-in Customer', '0000000000', 'Counter Sale', 0.00),
(2, 'Rajesh Sharma (Contractor)', '9876543210', 'Sector 14 Site', 4500.00),
(3, 'Amit Verma (Plumber)', '9898989898', 'New Colony', 1200.00);

CREATE TABLE IF NOT EXISTS `customer_payments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `customer_id` INT UNSIGNED NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `payment_mode` ENUM('cash', 'upi', 'card', 'bank') NOT NULL DEFAULT 'cash',
  `notes` VARCHAR(255) NULL,
  `received_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_cp_cust` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Purchases & Supplier Payments
CREATE TABLE IF NOT EXISTS `purchases` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `supplier_id` INT UNSIGNED NOT NULL,
  `supplier_invoice_no` VARCHAR(80) NULL,
  `purchase_date` DATE NOT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `notes` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_pur_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `purchase_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `purchase_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `quantity` DECIMAL(10,2) NOT NULL,
  `unit_cost` DECIMAL(10,2) NOT NULL,
  `gst_percent` DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  `line_total` DECIMAL(12,2) NOT NULL,
  CONSTRAINT `fk_pi_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pi_prod` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `supplier_payments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `supplier_id` INT UNSIGNED NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `payment_mode` ENUM('cash', 'upi', 'bank', 'cheque') NOT NULL DEFAULT 'bank',
  `notes` VARCHAR(255) NULL,
  `paid_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_sp_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Sales Invoices & Returns (Credit Notes)
CREATE TABLE IF NOT EXISTS `invoices` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `invoice_number` VARCHAR(60) NOT NULL UNIQUE,
  `customer_id` INT UNSIGNED NULL,
  `customer_name` VARCHAR(150) NOT NULL DEFAULT 'Walk-in Customer',
  `customer_phone` VARCHAR(30) NULL,
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `grand_total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `payment_mode` ENUM('cash', 'upi', 'card', 'credit') NOT NULL DEFAULT 'cash',
  `status` ENUM('paid', 'partial', 'unpaid', 'returned') NOT NULL DEFAULT 'paid',
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_inv_date` (`created_at`),
  CONSTRAINT `fk_inv_cust` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `invoice_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `invoice_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `product_name` VARCHAR(200) NOT NULL,
  `unit_label` VARCHAR(30) DEFAULT 'pc',
  `quantity` DECIMAL(10,2) NOT NULL,
  `unit_price` DECIMAL(10,2) NOT NULL,
  `purchase_price` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `gst_percent` DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  `tax_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `line_total` DECIMAL(12,2) NOT NULL,
  CONSTRAINT `fk_ii_inv` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ii_prod` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `sales_returns` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `credit_note_number` VARCHAR(60) NOT NULL UNIQUE,
  `invoice_id` INT UNSIGNED NOT NULL,
  `total_refund` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `reason` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_sr_inv` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `sales_return_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `return_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `quantity` DECIMAL(10,2) NOT NULL,
  `refund_amount` DECIMAL(12,2) NOT NULL,
  CONSTRAINT `fk_sri_sr` FOREIGN KEY (`return_id`) REFERENCES `sales_returns`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sri_prod` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;
