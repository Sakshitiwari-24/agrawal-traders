-- =============================================================================
-- Agrawal Traders - Enterprise Migration v2 (Milestones 7-10)
-- Run AFTER mysql_schema_and_seed.sql and migrations_billing_inventory.sql
-- =============================================================================

USE `agrawal_traders`;

-- 1. Products: HSN, Soft Delete, Price Tiers
ALTER TABLE `products`
  ADD COLUMN IF NOT EXISTS `hsn_code` VARCHAR(20) NULL AFTER `barcode`,
  ADD COLUMN IF NOT EXISTS `retail_price` DECIMAL(10,2) NULL AFTER `selling_price`,
  ADD COLUMN IF NOT EXISTS `wholesale_price` DECIMAL(10,2) NULL AFTER `retail_price`,
  ADD COLUMN IF NOT EXISTS `contractor_price` DECIMAL(10,2) NULL AFTER `wholesale_price`,
  ADD COLUMN IF NOT EXISTS `deleted_at` TIMESTAMP NULL DEFAULT NULL;

UPDATE `products`
SET
  `hsn_code` = COALESCE(`hsn_code`, '3917'),
  `retail_price` = COALESCE(`retail_price`, `selling_price`),
  `wholesale_price` = COALESCE(`wholesale_price`, ROUND(COALESCE(`selling_price`, 0) * 0.92, 2)),
  `contractor_price` = COALESCE(`contractor_price`, ROUND(COALESCE(`selling_price`, 0) * 0.95, 2));

-- 2. Customers & Suppliers: Soft Delete
ALTER TABLE `customers` ADD COLUMN IF NOT EXISTS `deleted_at` TIMESTAMP NULL DEFAULT NULL;
ALTER TABLE `suppliers` ADD COLUMN IF NOT EXISTS `deleted_at` TIMESTAMP NULL DEFAULT NULL;

-- 3. Invoices: Tax Type (CGST/SGST vs IGST), Voiding, Share Token, Price Tier
ALTER TABLE `invoices`
  MODIFY COLUMN `status` ENUM('paid', 'partial', 'unpaid', 'returned', 'void') NOT NULL DEFAULT 'paid',
  ADD COLUMN IF NOT EXISTS `tax_type` ENUM('cgst_sgst', 'igst') NOT NULL DEFAULT 'cgst_sgst' AFTER `tax_amount`,
  ADD COLUMN IF NOT EXISTS `customer_gstin` VARCHAR(40) NULL AFTER `customer_phone`,
  ADD COLUMN IF NOT EXISTS `price_tier` ENUM('retail', 'wholesale', 'contractor') NOT NULL DEFAULT 'retail' AFTER `payment_mode`,
  ADD COLUMN IF NOT EXISTS `share_token` VARCHAR(64) NULL UNIQUE AFTER `status`,
  ADD COLUMN IF NOT EXISTS `void_reason` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `voided_at` TIMESTAMP NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `voided_by` INT UNSIGNED NULL;

ALTER TABLE `invoice_items`
  ADD COLUMN IF NOT EXISTS `hsn_code` VARCHAR(20) NULL AFTER `product_name`;

-- 4. Settings: UPI ID & HTTPS Enforcement
ALTER TABLE `settings`
  ADD COLUMN IF NOT EXISTS `upi_id` VARCHAR(120) NULL DEFAULT 'agrawaltraders@upi',
  ADD COLUMN IF NOT EXISTS `enforce_https` TINYINT(1) NOT NULL DEFAULT 0;

-- 5. Admin Users: Optional TOTP 2FA
ALTER TABLE `admin_users`
  ADD COLUMN IF NOT EXISTS `totp_secret` VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS `totp_enabled` TINYINT(1) NOT NULL DEFAULT 0;

-- 6. Full Audit Log
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NULL,
  `user_email` VARCHAR(150) NULL,
  `action` VARCHAR(80) NOT NULL,
  `table_name` VARCHAR(80) NOT NULL,
  `record_id` VARCHAR(64) NULL,
  `old_values` JSON NULL,
  `new_values` JSON NULL,
  `ip_address` VARCHAR(64) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_al_table` (`table_name`, `created_at`)
) ENGINE=InnoDB;

-- 7. Login Rate Limiting
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `ip_address` VARCHAR(64) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 1,
  `locked_until` DATETIME NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_ip_email` (`ip_address`, `email`)
) ENGINE=InnoDB;

-- 8. Multi-Unit Conversions per Item
CREATE TABLE IF NOT EXISTS `product_units` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT UNSIGNED NOT NULL,
  `unit_name` VARCHAR(40) NOT NULL,
  `conversion_factor` DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
  `selling_price` DECIMAL(10,2) NULL,
  CONSTRAINT `fk_pu_prod` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Quotations (Convertible to Invoices)
CREATE TABLE IF NOT EXISTS `quotations` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `quote_number` VARCHAR(60) NOT NULL UNIQUE,
  `customer_id` INT UNSIGNED NULL,
  `customer_name` VARCHAR(150) NOT NULL,
  `customer_phone` VARCHAR(30) NULL,
  `price_tier` ENUM('retail', 'wholesale', 'contractor') NOT NULL DEFAULT 'retail',
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `grand_total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status` ENUM('draft', 'sent', 'converted', 'cancelled') NOT NULL DEFAULT 'draft',
  `converted_invoice_id` INT UNSIGNED NULL,
  `valid_until` DATE NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `quotation_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `quotation_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `product_name` VARCHAR(200) NOT NULL,
  `unit_label` VARCHAR(30) DEFAULT 'pc',
  `quantity` DECIMAL(10,2) NOT NULL,
  `unit_price` DECIMAL(10,2) NOT NULL,
  `gst_percent` DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  `line_total` DECIMAL(12,2) NOT NULL,
  CONSTRAINT `fk_qi_quote` FOREIGN KEY (`quotation_id`) REFERENCES `quotations`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Expenses
CREATE TABLE IF NOT EXISTS `expenses` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'General',
  `amount` DECIMAL(12,2) NOT NULL,
  `expense_date` DATE NOT NULL,
  `notes` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 11. Day-End Cash Closing
CREATE TABLE IF NOT EXISTS `cash_closings` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `closing_date` DATE NOT NULL UNIQUE,
  `opening_cash` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `expected_cash` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `actual_cash` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `variance` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `notes` VARCHAR(255) NULL,
  `closed_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 12. Purchase Orders (Auto-Reorder)
CREATE TABLE IF NOT EXISTS `purchase_orders` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `po_number` VARCHAR(60) NOT NULL UNIQUE,
  `supplier_id` INT UNSIGNED NOT NULL,
  `status` ENUM('draft', 'sent', 'received', 'cancelled') NOT NULL DEFAULT 'draft',
  `total_estimated` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_po_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `purchase_order_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `po_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `quantity` DECIMAL(10,2) NOT NULL,
  `estimated_cost` DECIMAL(10,2) NOT NULL,
  CONSTRAINT `fk_poi_po` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. Physical Stock Audits
CREATE TABLE IF NOT EXISTS `stock_audits` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `audit_date` DATE NOT NULL,
  `notes` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `stock_audit_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `audit_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `system_qty` DECIMAL(10,2) NOT NULL,
  `counted_qty` DECIMAL(10,2) NOT NULL,
  `variance` DECIMAL(10,2) NOT NULL,
  CONSTRAINT `fk_sai_sa` FOREIGN KEY (`audit_id`) REFERENCES `stock_audits`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;
