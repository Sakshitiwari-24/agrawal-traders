-- =============================================================================
-- Agrawal Traders - MySQL 8 / MariaDB Schema & Seed Data
-- Import this file via phpMyAdmin or: mysql -u root -p agrawal_traders < mysql_schema_and_seed.sql
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `agrawal_traders` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `agrawal_traders`;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(150) NOT NULL UNIQUE,
  `parent_id` INT UNSIGNED NULL,
  `image_url` VARCHAR(255) DEFAULT 'images/cat-tools.jpg',
  `description` TEXT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_cat_parent` FOREIGN KEY (`parent_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `brands` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL UNIQUE,
  `slug` VARCHAR(120) NOT NULL UNIQUE,
  `logo_url` VARCHAR(255) NULL,
  `description` TEXT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `brand_categories` (
  `brand_id` INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`brand_id`, `category_id`),
  CONSTRAINT `fk_bc_brand` FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bc_cat` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `units` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(60) NOT NULL UNIQUE,
  `short_label` VARCHAR(30) NOT NULL,
  `slug` VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(200) NOT NULL UNIQUE,
  `sku` VARCHAR(80) UNIQUE,
  `category_id` INT UNSIGNED NOT NULL,
  `brand_id` INT UNSIGNED NULL,
  `unit_id` INT UNSIGNED NULL,
  `description` TEXT NULL,
  `specs_json` JSON NULL,
  `mrp` DECIMAL(10,2) NULL,
  `selling_price` DECIMAL(10,2) NULL,
  `price_mode` ENUM('inherit', 'show', 'ask') NOT NULL DEFAULT 'inherit',
  `show_price` TINYINT(1) NOT NULL DEFAULT 1,
  `in_stock` TINYINT(1) NOT NULL DEFAULT 1,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `is_new` TINYINT(1) NOT NULL DEFAULT 0,
  `is_bestseller` TINYINT(1) NOT NULL DEFAULT 0,
  `image_url` VARCHAR(255) DEFAULT 'images/cat-tools.jpg',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FULLTEXT KEY `ft_products_search` (`name`, `sku`, `description`),
  CONSTRAINT `fk_prod_cat` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_prod_brand` FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_prod_unit` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `product_variants` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT UNSIGNED NOT NULL,
  `label` VARCHAR(120) NOT NULL,
  `sku` VARCHAR(80) NULL,
  `mrp` DECIMAL(10,2) NULL,
  `selling_price` DECIMAL(10,2) NULL,
  `in_stock` TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT `fk_var_prod` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `enquiries` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `customer_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `email` VARCHAR(150) NULL,
  `customer_type` ENUM('Homeowner', 'Contractor', 'Plumber', 'Builder') NOT NULL DEFAULT 'Homeowner',
  `message` TEXT NULL,
  `status` ENUM('New', 'Contacted', 'Quoted', 'Closed') NOT NULL DEFAULT 'New',
  `source` ENUM('cart', 'contact', 'bulk') NOT NULL DEFAULT 'contact',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `enquiry_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `enquiry_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NULL,
  `product_name` VARCHAR(200) NOT NULL,
  `variant_label` VARCHAR(120) NULL,
  `unit_label` VARCHAR(30) DEFAULT 'pc',
  `quantity` INT NOT NULL DEFAULT 1,
  CONSTRAINT `fk_ei_enq` FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('owner', 'staff') NOT NULL DEFAULT 'owner',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- SEED DATA
-- -----------------------------------------------------------------------------

-- Default Admin: admin@agrawaltraders.com / password (Change immediately after login!)
INSERT IGNORE INTO `admin_users` (`email`, `password_hash`, `role`) VALUES
('admin@agrawaltraders.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'owner');

INSERT IGNORE INTO `units` (`id`, `name`, `short_label`, `slug`) VALUES
(1, 'Piece', 'pc', 'piece'),
(2, 'Metre', 'm', 'metre'),
(3, 'Length (3 m)', '3m length', 'length-3m'),
(4, 'Length (6 m)', '6m length', 'length-6m'),
(5, 'Box', 'box', 'box'),
(6, 'Sq. Ft.', 'sq.ft', 'sq-ft'),
(7, 'Kilogram', 'kg', 'kg'),
(8, 'Litre', 'L', 'litre'),
(9, 'Set', 'set', 'set');

INSERT IGNORE INTO `categories` (`id`, `name`, `slug`, `parent_id`, `image_url`, `sort_order`) VALUES
(1, 'Pipes & Fittings', 'pipes-fittings', NULL, 'images/cat-pipes.jpg', 1),
(2, 'Tiles', 'tiles', NULL, 'images/cat-tiles.jpg', 2),
(3, 'Sanitaryware', 'sanitaryware', NULL, 'images/cat-sanitaryware.jpg', 3),
(4, 'Bathroom Fittings', 'bathroom-fittings', NULL, 'images/cat-taps.jpg', 4),
(5, 'Water Tanks & Storage', 'water-tanks-storage', NULL, 'images/cat-tanks.jpg', 5),
(6, 'General Hardware', 'general-hardware', NULL, 'images/cat-tools.jpg', 6),
(7, 'CPVC & UPVC Pipes', 'cpvc-upvc-pipes', 1, 'images/cat-pipes.jpg', 1),
(8, 'Pipe Fittings & Solvent', 'pipe-fittings', 1, 'images/cat-pipes.jpg', 2),
(9, 'Floor & Vitrified Tiles', 'floor-vitrified-tiles', 2, 'images/cat-tiles.jpg', 1),
(10, 'Wall & Parking Tiles', 'wall-parking-tiles', 2, 'images/cat-tiles.jpg', 2),
(11, 'Wash Basins', 'wash-basins', 3, 'images/cat-sanitaryware.jpg', 1),
(12, 'Water Closets / Commodes', 'water-closets', 3, 'images/cat-sanitaryware.jpg', 2),
(13, 'Taps & Showers', 'taps-showers', 4, 'images/cat-taps.jpg', 1),
(14, 'Overhead Water Tanks', 'overhead-tanks', 5, 'images/cat-tanks.jpg', 1),
(15, 'Tools & Electricals', 'tools-electricals', 6, 'images/cat-tools.jpg', 1);

INSERT IGNORE INTO `brands` (`id`, `name`, `slug`, `description`, `is_featured`) VALUES
(1, 'Astral', 'astral', 'Lead-free CPVC, UPVC, and SWR plumbing pipe systems.', 1),
(2, 'Finolex', 'finolex', 'ISI-marked agricultural, plumbing, and SWR pipes.', 1),
(3, 'Supreme', 'supreme', 'Plastic piping systems and overhead water storage tanks.', 1),
(4, 'Plasto', 'plasto', 'Pipes, fittings, and multi-layer water storage tanks.', 1),
(5, 'Ashirvad', 'ashirvad', 'FlowGuard Plus CPVC & uPVC pipes and fittings.', 1),
(6, 'Prince', 'prince', 'Easyfit uPVC, Flowfit CPVC, and drainage systems.', 1),
(7, 'Kajaria', 'kajaria', 'Vitrified floor and ceramic wall tiles.', 1),
(8, 'Somany', 'somany', 'Designer ceramic, glazed vitrified tiles, and sanitaryware.', 1),
(9, 'Johnson', 'johnson', 'H&R Johnson floor, wall, and Endura parking tiles.', 1),
(10, 'Orient Bell', 'orient-bell', 'Floor, wall, and anti-skid outdoor tiles.', 1),
(11, 'Nitco', 'nitco', 'Premium marble-finish vitrified and outdoor tiles.', 1),
(12, 'Hindware', 'hindware', 'Ceramic wash basins, commodes, cisterns, and bath fittings.', 1),
(13, 'Cera', 'cera', 'Modern sanitaryware, faucets, and vitrified tiles.', 1),
(14, 'Parryware', 'parryware', 'Trusted bathroom commodes, basins, and brass faucets.', 1),
(15, 'Jaquar', 'jaquar', 'Complete bathing solutions, mixers, showers, and basins.', 1),
(16, 'Bosch', 'bosch', 'German-engineered power tools and drill accessories.', 1);

INSERT IGNORE INTO `products`
(`name`, `slug`, `sku`, `category_id`, `brand_id`, `unit_id`, `description`, `specs_json`, `mrp`, `selling_price`, `price_mode`, `in_stock`, `is_featured`, `is_bestseller`, `image_url`) VALUES
('Astral CPVC Pro Pipe 25mm (3m)', 'astral-cpvc-25mm-3m', 'AST-CP25', 7, 1, 3, 'SDR 11 lead-free CPVC hot & cold water plumbing pipe.', '{"Material":"CPVC","Size":"25mm (1 inch)","Length":"3 m","Class":"SDR 11"}', 420.00, 345.00, 'show', 1, 1, 1, 'images/cat-pipes.jpg'),
('Finolex SWR Ringfit Pipe 110mm (3m)', 'finolex-swr-110mm', 'FIN-SWR110', 7, 2, 3, 'Type B heavy-duty SWR soil & waste drainage pipe.', '{"Material":"PVC","Size":"110mm (4 inch)","Length":"3 m","Class":"Type B"}', 1050.00, 890.00, 'show', 1, 1, 1, 'images/cat-pipes.jpg'),
('Astral CPVC Brass Elbow 90° (25x15mm)', 'astral-brass-elbow', 'AST-BE25', 8, 1, 1, 'Leak-proof brass threaded transition elbow for tap points.', '{"Type":"Elbow","Size":"25x15mm","Material":"CPVC + Brass"}', 175.00, 145.00, 'show', 1, 0, 1, 'images/cat-pipes.jpg'),
('Kajaria Eternity 600x600mm Matt Tile', 'kajaria-600x600-matt', 'KAJ-600M', 9, 7, 5, 'Double-charge matt stone finish vitrified floor tile (15.5 sq.ft/box).', '{"Size":"600x600 mm","Finish":"Matt","Sq.Ft/Box":"15.5"}', 1240.00, 990.00, 'show', 1, 1, 1, 'images/cat-tiles.jpg'),
('Somany Duragres 800x800mm Glossy Tile', 'somany-800x800-glossy', 'SOM-800G', 9, 8, 5, 'Large-format glazed vitrified marble-look floor tile (20.66 sq.ft/box).', '{"Size":"800x800 mm","Finish":"Glossy","Sq.Ft/Box":"20.66"}', 1950.00, 1590.00, 'show', 1, 1, 0, 'images/cat-tiles.jpg'),
('Johnson Endura 300x300mm Parking Tile', 'johnson-parking-300', 'JHN-PRK300', 10, 9, 5, '12mm thick high-load anti-skid outdoor driveway tile.', '{"Size":"300x300 mm","Thickness":"12 mm","Finish":"Anti-Skid"}', 790.00, 650.00, 'show', 1, 0, 1, 'images/cat-tiles.jpg'),
('Hindware Flora Wall Hung Wash Basin', 'hindware-flora-basin', 'HND-WB01', 11, 12, 1, 'Compact 550x400mm glossy white vitreous china wall-mounted basin.', '{"Type":"Wall-Hung","Size":"550x400 mm","Colour":"White"}', 3100.00, 2450.00, 'show', 1, 1, 1, 'images/cat-sanitaryware.jpg'),
('Hindware Sleek One-Piece Rimless EWC', 'hindware-rimless-ewc', 'HND-WC01', 12, 12, 1, 'S-Trap 220mm siphonic dual-flush rimless commode with soft-close seat.', '{"Type":"EWC","Trap":"S-Trap 220mm","Flush":"3/6L"}', 12400.00, 9800.00, 'show', 1, 1, 1, 'images/cat-sanitaryware.jpg'),
('Jaquar Florentine Single Lever Basin Mixer', 'jaquar-florentine-mixer', 'JAQ-FLR01', 13, 15, 1, 'Solid brass mirror-chrome single lever basin mixer with braided hoses.', '{"Finish":"Chrome","Cartridge":"35mm Ceramic","Warranty":"10 Years"}', 4250.00, 3450.00, 'show', 1, 1, 1, 'images/cat-taps.jpg'),
('Jaquar Overhead Rain Shower 200mm', 'jaquar-rain-shower-200', 'JAQ-SHW01', 13, 15, 1, 'Ultra-slim SS 304 8-inch rain shower with anti-scale nozzles.', '{"Finish":"Chrome","Size":"200 mm","Material":"SS 304"}', 3300.00, 2650.00, 'show', 1, 0, 1, 'images/cat-taps.jpg'),
('Plasto Triple-Layer Overhead Tank 1000L', 'plasto-3layer-1000l', 'PLS-1000', 14, 4, 1, '100% virgin food-grade UV-stabilized 3-layer white water tank.', '{"Capacity":"1000 Litres","Layers":"3 Layers","Colour":"White"}', 8200.00, 6800.00, 'show', 1, 1, 1, 'images/cat-tanks.jpg'),
('Bosch GSB 500W Impact Drill Kit', 'bosch-gsb-500w-kit', 'BSH-500K', 15, 16, 9, '500W corded impact drill with 100-piece masonry/wood/metal bit kit.', '{"Power":"500W","Chuck":"13 mm","Warranty":"1 Year"}', 4490.00, 3450.00, 'show', 1, 1, 1, 'images/cat-tools.jpg');
