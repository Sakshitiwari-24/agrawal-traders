<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// -----------------------------------------------------------------------------
// 1. BUSINESS DETAILS (Edit these placeholders or override via Admin Settings)
// -----------------------------------------------------------------------------
define('SHOP_NAME', 'Agrawal Traders');
define('SHOP_ADDRESS', '[ADDRESS]');
define('SHOP_PHONE', '[NUMBER]');
define('SHOP_WHATSAPP', '919999999999'); // Country code + 10-digit number
define('SHOP_EMAIL', 'info@agrawaltraders.com');
define('SHOP_TIMINGS', 'Mon-Sat 9:00 AM - 8:00 PM');
define('SHOP_GST', '[GST NO.]');
define('GLOBAL_PRICE_MODE', 'ask'); // 'show' or 'ask'
define('PRICE_DISCLAIMER', 'Prices may change, confirm before ordering.');

// -----------------------------------------------------------------------------
// 2. MYSQL DATABASE CONNECTION (Update with your XAMPP / cPanel credentials)
// -----------------------------------------------------------------------------
define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_NAME', getenv('DB_NAME') ?: 'agrawal_traders');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') ?: '');

function getDB(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    return $pdo;
}

function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
}

function buildWhatsAppUrl(string $message): string
{
    $num = preg_replace('/\D+/', '', SHOP_WHATSAPP);
    return 'https://wa.me/' . $num . '?text=' . rawurlencode($message);
}

function isPriceVisible(array $product): bool
{
    $mode = $product['price_mode'] ?? 'inherit';
    if ($mode === 'show') return $product['selling_price'] !== null;
    if ($mode === 'ask') return false;
    return GLOBAL_PRICE_MODE === 'show' && !empty($product['show_price']) && $product['selling_price'] !== null;
}
