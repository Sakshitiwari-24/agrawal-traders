<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';
require_once __DIR__ . '/security.php';
loadEnv(dirname(__DIR__) . '/.env');

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    session_start();
}

// -----------------------------------------------------------------------------
// 1. DATABASE CONNECTION (from .env)
// -----------------------------------------------------------------------------
define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_NAME', getenv('DB_NAME') ?: 'agrawal_traders');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') ?: '');
define('SESSION_TIMEOUT_MINUTES', max(5, (int)(getenv('SESSION_TIMEOUT_MINUTES') ?: 60)));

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

// -----------------------------------------------------------------------------
// 2. SHOP SETTINGS (loaded from MySQL `settings` table with safe defaults)
// -----------------------------------------------------------------------------
function getShopSettings(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $defaults = [
        'shop_name' => 'Agrawal Traders',
        'address' => '[ADDRESS]',
        'phone' => '[NUMBER]',
        'whatsapp_number' => '919999999999',
        'email' => 'info@agrawaltraders.com',
        'timings' => 'Mon-Sat 9:00 AM - 8:00 PM',
        'gst_no' => '[GST NO.]',
        'logo_url' => '',
        'invoice_prefix' => 'AT',
        'next_invoice_number' => 1,
        'invoice_footer' => 'Goods once sold will be exchanged within 7 days with original bill. Subject to local jurisdiction.',
        'gst_mode' => 'exclusive',
        'allow_negative_stock' => 0,
        'global_price_mode' => 'ask',
        'price_disclaimer' => 'Prices may change, confirm before ordering.',
    ];

    try {
        $row = getDB()->query("SELECT * FROM settings LIMIT 1")->fetch();
        if ($row) {
            $cached = array_merge($defaults, $row);
            return $cached;
        }
    } catch (Throwable $e) {
        // Table may not exist before migration; use defaults
    }

    $cached = $defaults;
    return $cached;
}

$__settings = getShopSettings();
enforceHttpsIfEnabled($__settings);
define('SHOP_NAME', (string)$__settings['shop_name']);
define('SHOP_ADDRESS', (string)$__settings['address']);
define('SHOP_PHONE', (string)$__settings['phone']);
define('SHOP_WHATSAPP', (string)$__settings['whatsapp_number']);
define('SHOP_EMAIL', (string)$__settings['email']);
define('SHOP_TIMINGS', (string)$__settings['timings']);
define('SHOP_GST', (string)$__settings['gst_no']);
define('GLOBAL_PRICE_MODE', (string)$__settings['global_price_mode']);
define('PRICE_DISCLAIMER', (string)$__settings['price_disclaimer']);

// -----------------------------------------------------------------------------
// 3. SECURITY, CSRF, AUTH & ROLE HELPERS
// -----------------------------------------------------------------------------
function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
}

function csrfToken(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrfField(): string
{
    return '<input type="hidden" name="csrf_token" value="' . e(csrfToken()) . '" />';
}

function verifyCsrf(): void
{
    $token = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        http_response_code(403);
        exit('Invalid CSRF token. Please refresh the page and try again.');
    }
}

function requireAuth(array $allowedRoles = ['owner', 'staff']): array
{
    if (empty($_SESSION['admin_id'])) {
        header('Location: login.php');
        exit;
    }

    $now = time();
    $lastActive = (int)($_SESSION['last_activity'] ?? $now);
    if (($now - $lastActive) > (SESSION_TIMEOUT_MINUTES * 60)) {
        session_unset();
        session_destroy();
        header('Location: login.php?timeout=1');
        exit;
    }
    $_SESSION['last_activity'] = $now;

    $role = $_SESSION['admin_role'] ?? 'staff';
    if (!in_array($role, $allowedRoles, true)) {
        http_response_code(403);
        exit('Access denied: insufficient permissions.');
    }

    return [
        'id' => (int)$_SESSION['admin_id'],
        'email' => (string)($_SESSION['admin_email'] ?? ''),
        'role' => (string)$role,
    ];
}

function isOwner(): bool
{
    return ($_SESSION['admin_role'] ?? '') === 'owner';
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
