<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$typeFilter = $_GET['type'] ?? '';
$where = $typeFilter ? "WHERE sm.type = ?" : "";
$stmt = $pdo->prepare("
    SELECT sm.*, p.name AS product_name, p.sku, u.email AS user_email
    FROM stock_movements sm
    JOIN products p ON p.id = sm.product_id
    LEFT JOIN admin_users u ON u.id = sm.created_by
    $where
    ORDER BY sm.id DESC LIMIT 200
");
$stmt->execute($typeFilter ? [$typeFilter] : []);
$rows = $stmt->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Stock Movement Ledger | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-7xl mx-auto px-4 py-6 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Stock Movement Ledger</h1>
      <div class="flex gap-2 text-xs font-semibold">
        <a href="stock_ledger.php" class="px-3 py-1.5 rounded-lg border bg-white">All</a>
        <a href="stock_ledger.php?type=in" class="px-3 py-1.5 rounded-lg border bg-emerald-50 text-emerald-800">Stock In</a>
        <a href="stock_ledger.php?type=out" class="px-3 py-1.5 rounded-lg border bg-red-50 text-red-700">Stock Out</a>
        <a href="stock_ledger.php?type=return" class="px-3 py-1.5 rounded-lg border bg-blue-50 text-blue-800">Returns</a>
        <a href="stock_ledger.php?type=adjustment" class="px-3 py-1.5 rounded-lg border bg-amber-50 text-amber-800">Adjustments</a>
      </div>
    </div>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr><th class="p-3">Date</th><th class="p-3">Product</th><th class="p-3">Type</th><th class="p-3">Change</th><th class="p-3">Balance</th><th class="p-3">Reason</th><th class="p-3">By</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <?php foreach ($rows as $r): ?>
            <tr>
              <td class="p-3 text-xs text-slate-500"><?= e($r['created_at']) ?></td>
              <td class="p-3 font-medium"><?= e($r['product_name']) ?></td>
              <td class="p-3 uppercase text-xs font-bold"><?= e($r['type']) ?></td>
              <td class="p-3 font-bold <?= (float)$r['qty_change'] >= 0 ? 'text-emerald-700' : 'text-red-600' ?>">
                <?= (float)$r['qty_change'] >= 0 ? '+' : '' ?><?= (float)$r['qty_change'] ?>
              </td>
              <td class="p-3 font-semibold"><?= (float)$r['balance_after'] ?></td>
              <td class="p-3 text-xs"><?= e($r['reason'] ?? '-') ?></td>
              <td class="p-3 text-xs text-slate-500"><?= e($r['user_email'] ?? 'System') ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </main>
</body>
</html>
