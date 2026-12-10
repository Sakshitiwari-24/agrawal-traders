<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$tableFilter = trim($_GET['table'] ?? '');
$where = $tableFilter !== '' ? 'WHERE table_name = ?' : '';
$stmt = $pdo->prepare("SELECT * FROM audit_logs $where ORDER BY id DESC LIMIT 200");
$stmt->execute($tableFilter !== '' ? [$tableFilter] : []);
$logs = $stmt->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Audit Log | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-7xl mx-auto px-4 py-6 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Full Security &amp; Activity Audit Log</h1>
      <form method="GET" class="flex gap-2 text-xs">
        <select name="table" class="rounded-lg border px-3 py-1.5 bg-white">
          <option value="">All Modules</option>
          <option value="products" <?= $tableFilter === 'products' ? 'selected' : '' ?>>Products &amp; Prices</option>
          <option value="invoices" <?= $tableFilter === 'invoices' ? 'selected' : '' ?>>Invoices &amp; Voids</option>
          <option value="customers" <?= $tableFilter === 'customers' ? 'selected' : '' ?>>Customers</option>
          <option value="suppliers" <?= $tableFilter === 'suppliers' ? 'selected' : '' ?>>Suppliers</option>
          <option value="admin_users" <?= $tableFilter === 'admin_users' ? 'selected' : '' ?>>Logins &amp; Users</option>
        </select>
        <button type="submit" class="bg-blue-900 text-white px-3 py-1.5 rounded-lg font-semibold">Filter</button>
      </form>
    </div>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 uppercase text-slate-500">
            <tr><th class="p-3">Time</th><th class="p-3">User</th><th class="p-3">Action</th><th class="p-3">Table / ID</th><th class="p-3">Old Value</th><th class="p-3">New Value</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <?php foreach ($logs as $l): ?>
              <tr>
                <td class="p-3 text-slate-500 whitespace-nowrap"><?= e($l['created_at']) ?></td>
                <td class="p-3 font-medium"><?= e($l['user_email'] ?? 'System') ?><div class="text-[10px] text-slate-400"><?= e($l['ip_address'] ?? '') ?></div></td>
                <td class="p-3 font-bold text-blue-900"><?= e($l['action']) ?></td>
                <td class="p-3"><?= e($l['table_name']) ?> #<?= e($l['record_id'] ?? '-') ?></td>
                <td class="p-3 max-w-xs truncate font-mono text-[11px] text-red-700"><?= e($l['old_values'] ?? '-') ?></td>
                <td class="p-3 max-w-xs truncate font-mono text-[11px] text-emerald-700"><?= e($l['new_values'] ?? '-') ?></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    </div>
  </main>
</body>
</html>
