<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$flash = '';

// 1-Click SQL Backup Download
if (isset($_GET['backup_sql'])) {
    header('Content-Type: application/sql');
    header('Content-Disposition: attachment; filename="agrawal-traders-backup-' . date('Y-m-d') . '.sql"');
    $tables = ['settings', 'categories', 'brands', 'units', 'suppliers', 'products', 'customers', 'customer_payments', 'purchases', 'purchase_items', 'invoices', 'invoice_items', 'stock_movements', 'sales_returns', 'sales_return_items'];
    echo "-- Agrawal Traders MySQL Backup (" . date('Y-m-d H:i:s') . ")\n\n";
    foreach ($tables as $t) {
        $rows = $pdo->query("SELECT * FROM `$t`")->fetchAll();
        foreach ($rows as $r) {
            $cols = implode('`, `', array_keys($r));
            $vals = implode(', ', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), array_values($r)));
            echo "INSERT INTO `$t` (`$cols`) VALUES ($vals);\n";
        }
        echo "\n";
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['save_settings'])) {
    verifyCsrf();
    $stmt = $pdo->prepare("UPDATE settings SET shop_name=?, address=?, phone=?, whatsapp_number=?, gst_no=?, upi_id=?, logo_url=?, invoice_prefix=?, next_invoice_number=?, invoice_footer=?, gst_mode=?, allow_negative_stock=?, enforce_https=?, global_price_mode=? WHERE id=1");
    $stmt->execute([
        trim($_POST['shop_name'] ?? 'Agrawal Traders'),
        trim($_POST['address'] ?? ''),
        trim($_POST['phone'] ?? ''),
        trim($_POST['whatsapp_number'] ?? ''),
        trim($_POST['gst_no'] ?? ''),
        trim($_POST['upi_id'] ?? 'agrawaltraders@upi'),
        trim($_POST['logo_url'] ?? ''),
        trim($_POST['invoice_prefix'] ?? 'AT'),
        max(1, (int)($_POST['next_invoice_number'] ?? 1)),
        trim($_POST['invoice_footer'] ?? ''),
        ($_POST['gst_mode'] ?? 'exclusive') === 'inclusive' ? 'inclusive' : 'exclusive',
        isset($_POST['allow_negative_stock']) ? 1 : 0,
        isset($_POST['enforce_https']) ? 1 : 0,
        ($_POST['global_price_mode'] ?? 'ask') === 'show' ? 'show' : 'ask',
    ]);
    $flash = 'Settings saved successfully!';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['toggle_2fa'])) {
    verifyCsrf();
    $u = $pdo->prepare("SELECT totp_enabled, totp_secret FROM admin_users WHERE id = ?");
    $u->execute([$auth['id']]);
    $row = $u->fetch();
    if (!empty($row['totp_enabled'])) {
        $pdo->prepare("UPDATE admin_users SET totp_enabled = 0 WHERE id = ?")->execute([$auth['id']]);
        $flash = 'Owner 2FA disabled.';
    } else {
        $sec = !empty($row['totp_secret']) ? $row['totp_secret'] : generateTotpSecret();
        $pdo->prepare("UPDATE admin_users SET totp_secret = ?, totp_enabled = 1 WHERE id = ?")->execute([$sec, $auth['id']]);
        $flash = "Owner 2FA enabled! Add secret $sec to Google Authenticator.";
    }
}

$s = $pdo->query("SELECT * FROM settings WHERE id = 1 LIMIT 1")->fetch() ?: getShopSettings();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Settings &amp; Backup | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-4xl mx-auto px-4 py-6 space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Shop, Invoice &amp; Backup Settings</h1>
      <a href="?backup_sql=1" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl">
        Download Full SQL Backup
      </a>
    </div>

    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm"><?= e($flash) ?></div><?php endif; ?>

    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
      <?= csrfField() ?>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label class="block text-xs font-semibold mb-1">Shop Name</label><input type="text" name="shop_name" value="<?= e($s['shop_name']) ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold mb-1">GSTIN</label><input type="text" name="gst_no" value="<?= e($s['gst_no']) ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold mb-1">Phone</label><input type="text" name="phone" value="<?= e($s['phone']) ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold mb-1">WhatsApp Number</label><input type="text" name="whatsapp_number" value="<?= e($s['whatsapp_number']) ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
      </div>

      <div><label class="block text-xs font-semibold mb-1">Address</label><input type="text" name="address" value="<?= e($s['address']) ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label class="block text-xs font-semibold mb-1">UPI ID (for Invoice QR)</label><input type="text" name="upi_id" value="<?= e($s['upi_id'] ?? 'agrawaltraders@upi') ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold mb-1">Logo URL (Optional)</label><input type="text" name="logo_url" value="<?= e($s['logo_url'] ?? '') ?>" placeholder="https://.../logo.png" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div><label class="block text-xs font-semibold mb-1">Invoice Prefix</label><input type="text" name="invoice_prefix" value="<?= e($s['invoice_prefix']) ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold mb-1">Next Invoice #</label><input type="number" name="next_invoice_number" value="<?= (int)$s['next_invoice_number'] ?>" class="w-full rounded-lg border px-3 py-2 text-sm" /></div>
        <div>
          <label class="block text-xs font-semibold mb-1">POS GST Mode</label>
          <select name="gst_mode" class="w-full rounded-lg border px-3 py-2 text-sm bg-white">
            <option value="exclusive" <?= $s['gst_mode'] === 'exclusive' ? 'selected' : '' ?>>Exclusive (Add GST)</option>
            <option value="inclusive" <?= $s['gst_mode'] === 'inclusive' ? 'selected' : '' ?>>Inclusive (In Price)</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Public Catalogue Prices</label>
          <select name="global_price_mode" class="w-full rounded-lg border px-3 py-2 text-sm bg-white">
            <option value="ask" <?= $s['global_price_mode'] === 'ask' ? 'selected' : '' ?>>Ask Price (Hidden)</option>
            <option value="show" <?= $s['global_price_mode'] === 'show' ? 'selected' : '' ?>>Show Prices</option>
          </select>
        </div>
      </div>

      <div><label class="block text-xs font-semibold mb-1">Invoice Footer / Terms</label><textarea name="invoice_footer" rows="2" class="w-full rounded-lg border px-3 py-2 text-sm"><?= e($s['invoice_footer']) ?></textarea></div>

      <label class="flex items-center gap-2 text-sm">
        <input type="checkbox" name="allow_negative_stock" value="1" <?= !empty($s['allow_negative_stock']) ? 'checked' : '' ?> />
        <span>Allow POS sale with warning when stock is insufficient (uncheck to hard-block)</span>
      </label>
      <label class="flex items-center gap-2 text-sm">
        <input type="checkbox" name="enforce_https" value="1" <?= !empty($s['enforce_https']) ? 'checked' : '' ?> />
        <span>Enforce HTTPS redirect in production (enable after SSL is active on Hostinger)</span>
      </label>

      <button type="submit" name="save_settings" value="1" class="bg-blue-900 hover:bg-blue-950 text-white font-semibold px-6 py-2.5 rounded-xl text-sm">Save Settings</button>
    </form>

    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between shadow-sm">
      <?= csrfField() ?>
      <div>
        <h2 class="font-bold text-base">Owner Two-Factor Authentication (TOTP 2FA)</h2>
        <p class="text-xs text-slate-500">Works with Google Authenticator / Authy on Hostinger.</p>
      </div>
      <button type="submit" name="toggle_2fa" value="1" class="bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-xl">Enable / Toggle 2FA</button>
    </form>
  </main>
</body>
</html>
