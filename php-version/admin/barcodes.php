<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$items = $pdo->query("SELECT id, name, sku, barcode, selling_price FROM products WHERE deleted_at IS NULL ORDER BY name ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Barcode Label Printer | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"></script>
  <style>@media print { .no-print { display: none !important; } }</style>
</head>
<body class="bg-slate-50 text-slate-900">
  <div class="no-print"><?php require_once __DIR__ . '/../includes/admin_nav.php'; ?></div>
  <main class="max-w-6xl mx-auto px-4 py-6 space-y-5">
    <div class="no-print flex items-center justify-between">
      <h1 class="text-2xl font-bold">Barcode Label Generator &amp; Print</h1>
      <button onclick="window.print()" class="bg-orange-500 text-white text-sm font-semibold px-5 py-2 rounded-xl">Print Labels</button>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <?php foreach ($items as $it): ?>
        <?php $code = $it['barcode'] ?: ($it['sku'] ?: ('AT' . str_pad((string)$it['id'], 6, '0', STR_PAD_LEFT))); ?>
        <div class="bg-white border border-slate-300 rounded-lg p-3 text-center space-y-1">
          <div class="text-[11px] font-bold truncate"><?= e(SHOP_NAME) ?></div>
          <div class="text-xs font-semibold truncate"><?= e($it['name']) ?></div>
          <svg class="barcode mx-auto" jsbarcode-value="<?= e($code) ?>" jsbarcode-height="36" jsbarcode-width="1.4" jsbarcode-fontSize="11"></svg>
          <div class="text-xs font-bold text-blue-950">MRP/Rate: &#8377;<?= number_format((float)$it['selling_price'], 2) ?></div>
        </div>
      <?php endforeach; ?>
    </div>
  </main>
  <script>JsBarcode(".barcode").init();</script>
</body>
</html>
