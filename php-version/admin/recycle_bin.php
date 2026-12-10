<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$flash = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();
    $type = $_POST['entity_type'] ?? '';
    $id = (int)($_POST['entity_id'] ?? 0);
    $table = match ($type) {
        'product' => 'products',
        'customer' => 'customers',
        'supplier' => 'suppliers',
        default => '',
    };

    if ($table !== '' && $id > 0) {
        if (isset($_POST['restore'])) {
            $pdo->prepare("UPDATE `$table` SET deleted_at = NULL WHERE id = ?")->execute([$id]);
            logAudit($pdo, 'restore', $table, $id, ['deleted_at' => 'set'], ['deleted_at' => null]);
            $flash = ucfirst($type) . ' restored from Recycle Bin.';
        } elseif (isset($_POST['purge'])) {
            try {
                $pdo->prepare("DELETE FROM `$table` WHERE id = ?")->execute([$id]);
                logAudit($pdo, 'permanent_delete', $table, $id, null, null);
                $flash = ucfirst($type) . ' permanently deleted.';
            } catch (Throwable $ex) {
                $flash = 'Cannot permanently delete because it is linked to historical invoices/purchases.';
            }
        }
    }
}

$delProducts = $pdo->query("SELECT id, name, sku, deleted_at FROM products WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC")->fetchAll();
$delCustomers = $pdo->query("SELECT id, name, phone, deleted_at FROM customers WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC")->fetchAll();
$delSuppliers = $pdo->query("SELECT id, name, phone, deleted_at FROM suppliers WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Recycle Bin | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-6xl mx-auto px-4 py-6 space-y-6">
    <h1 class="text-2xl font-bold">Recycle Bin (Soft-Deleted Records)</h1>
    <?php if ($flash): ?><div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm"><?= e($flash) ?></div><?php endif; ?>

    <?php foreach ([['product', 'Deleted Items', $delProducts], ['customer', 'Deleted Customers', $delCustomers], ['supplier', 'Deleted Suppliers', $delSuppliers]] as [$type, $heading, $rows]): ?>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <h2 class="font-bold text-base mb-3"><?= e($heading) ?> (<?= count($rows) ?>)</h2>
        <?php if (empty($rows)): ?>
          <p class="text-xs text-slate-400">Empty.</p>
        <?php else: ?>
          <ul class="divide-y divide-slate-100 text-sm">
            <?php foreach ($rows as $r): ?>
              <li class="py-2 flex items-center justify-between">
                <span><strong><?= e($r['name']) ?></strong> <span class="text-xs text-slate-500">(Deleted: <?= e($r['deleted_at']) ?>)</span></span>
                <form method="POST" class="flex gap-2">
                  <?= csrfField() ?>
                  <input type="hidden" name="entity_type" value="<?= e($type) ?>" />
                  <input type="hidden" name="entity_id" value="<?= (int)$r['id'] ?>" />
                  <button type="submit" name="restore" value="1" class="bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded">Restore</button>
                  <button type="submit" name="purge" value="1" onclick="return confirm('Permanently delete?')" class="bg-red-600 text-white text-xs font-semibold px-3 py-1 rounded">Purge</button>
                </form>
              </li>
            <?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>
    <?php endforeach; ?>
  </main>
</body>
</html>
