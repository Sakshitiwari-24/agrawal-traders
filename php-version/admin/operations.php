<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$flash = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();

    // 1. Add Expense
    if (isset($_POST['add_expense'])) {
        $pdo->prepare("INSERT INTO expenses (title, category, amount, expense_date, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)")
            ->execute([trim($_POST['title']), trim($_POST['category']), (float)$_POST['amount'], $_POST['expense_date'] ?: date('Y-m-d'), trim($_POST['notes'] ?? ''), $auth['id']]);
        $flash = 'Expense recorded.';
    }

    // 2. Day-End Cash Closing
    if (isset($_POST['close_cash'])) {
        $opening = (float)($_POST['opening_cash'] ?? 0);
        $actual = (float)($_POST['actual_cash'] ?? 0);
        $todayCash = (float)$pdo->query("SELECT COALESCE(SUM(paid_amount), 0) FROM invoices WHERE DATE(created_at) = CURDATE() AND payment_mode = 'cash' AND status <> 'void'")->fetchColumn();
        $expected = $opening + $todayCash;
        $variance = round($actual - $expected, 2);

        $pdo->prepare("INSERT INTO cash_closings (closing_date, opening_cash, expected_cash, actual_cash, variance, notes, closed_by) VALUES (CURDATE(), ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE opening_cash=VALUES(opening_cash), expected_cash=VALUES(expected_cash), actual_cash=VALUES(actual_cash), variance=VALUES(variance), notes=VALUES(notes)")
            ->execute([$opening, $expected, $actual, $variance, trim($_POST['notes'] ?? ''), $auth['id']]);
        $flash = "Day-end cash closed! Variance: ₹" . number_format($variance, 2);
    }

    // 3. Auto-Generate Purchase Order for Low Stock
    if (isset($_POST['create_po'])) {
        $supId = (int)$_POST['supplier_id'];
        $lowItems = $pdo->prepare("SELECT id, purchase_price, min_stock_level, stock_qty FROM products WHERE default_supplier_id = ? AND stock_qty <= min_stock_level AND deleted_at IS NULL");
        $lowItems->execute([$supId]);
        $rows = $lowItems->fetchAll();
        if (!empty($rows)) {
            $poNo = 'PO-' . date('ymd') . '-' . rand(100, 999);
            $totalEst = 0;
            foreach ($rows as $r) $totalEst += max(5, ((float)$r['min_stock_level'] * 2) - (float)$r['stock_qty']) * (float)$r['purchase_price'];
            $pdo->prepare("INSERT INTO purchase_orders (po_number, supplier_id, status, total_estimated, created_by) VALUES (?, ?, 'draft', ?, ?)")
                ->execute([$poNo, $supId, round($totalEst, 2), $auth['id']]);
            $poId = (int)$pdo->lastInsertId();
            $poi = $pdo->prepare("INSERT INTO purchase_order_items (po_id, product_id, quantity, estimated_cost) VALUES (?, ?, ?, ?)");
            foreach ($rows as $r) {
                $ordQty = max(5, ((float)$r['min_stock_level'] * 2) - (float)$r['stock_qty']);
                $poi->execute([$poId, $r['id'], $ordQty, $r['purchase_price']]);
            }
            $flash = "Purchase Order $poNo generated for supplier!";
        }
    }

    // 4. Physical Stock Audit
    if (isset($_POST['submit_audit'])) {
        $prodId = (int)$_POST['product_id'];
        $counted = (float)$_POST['counted_qty'];
        $cur = $pdo->prepare("SELECT stock_qty FROM products WHERE id = ?");
        $cur->execute([$prodId]);
        $sysQty = (float)$cur->fetchColumn();
        $var = round($counted - $sysQty, 2);

        $pdo->beginTransaction();
        $pdo->prepare("INSERT INTO stock_audits (audit_date, notes, created_by) VALUES (CURDATE(), ?, ?)")->execute(["Audit adjustment", $auth['id']]);
        $aid = (int)$pdo->lastInsertId();
        $pdo->prepare("INSERT INTO stock_audit_items (audit_id, product_id, system_qty, counted_qty, variance) VALUES (?, ?, ?, ?, ?)")->execute([$aid, $prodId, $sysQty, $counted, $var]);
        $pdo->prepare("UPDATE products SET stock_qty = ?, in_stock = ? WHERE id = ?")->execute([$counted, $counted > 0 ? 1 : 0, $prodId]);
        $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reference_id, reason, created_by) VALUES (?, 'adjustment', ?, ?, 'audit', ?, 'Physical stock audit', ?)")
            ->execute([$prodId, $var, $counted, $aid, $auth['id']]);
        $pdo->commit();
        $flash = "Physical stock audit saved! Variance: $var";
    }
}

$expenses = $pdo->query("SELECT * FROM expenses ORDER BY id DESC LIMIT 15")->fetchAll();
$closings = $pdo->query("SELECT * FROM cash_closings ORDER BY closing_date DESC LIMIT 7")->fetchAll();
$suppliers = $pdo->query("SELECT id, name FROM suppliers WHERE deleted_at IS NULL")->fetchAll();
$products = $pdo->query("SELECT id, name, stock_qty FROM products WHERE deleted_at IS NULL ORDER BY name ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Business Operations | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <h1 class="text-2xl font-bold">Operations: Expenses, Cash Closing, Reorder POs &amp; Stock Audit</h1>
    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm"><?= e($flash) ?></div><?php endif; ?>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Expenses -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 class="font-bold text-base text-blue-950">Expense Tracking</h2>
        <form method="POST" class="grid grid-cols-2 gap-2">
          <?= csrfField() ?>
          <input type="text" name="title" required placeholder="Expense (e.g. Tempo Freight)" class="rounded-lg border px-3 py-1.5 text-sm col-span-2" />
          <input type="text" name="category" value="Transport" placeholder="Category" class="rounded-lg border px-3 py-1.5 text-sm" />
          <input type="number" step="0.01" name="amount" required placeholder="Amount ₹" class="rounded-lg border px-3 py-1.5 text-sm" />
          <input type="date" name="expense_date" value="<?= date('Y-m-d') ?>" class="rounded-lg border px-3 py-1.5 text-sm" />
          <button type="submit" name="add_expense" value="1" class="bg-blue-900 text-white text-xs font-semibold rounded-lg py-2">Add Expense</button>
        </form>
        <ul class="divide-y divide-slate-100 text-xs max-h-40 overflow-y-auto">
          <?php foreach ($expenses as $ex): ?>
            <li class="py-1.5 flex justify-between"><span><?= e($ex['title']) ?> (<?= e($ex['expense_date']) ?>)</span><strong class="text-red-600">&#8377;<?= number_format((float)$ex['amount'], 2) ?></strong></li>
          <?php endforeach; ?>
        </ul>
      </div>

      <!-- Day-End Cash Closing -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 class="font-bold text-base text-blue-950">Day-End Cash Closing</h2>
        <form method="POST" class="grid grid-cols-2 gap-2">
          <?= csrfField() ?>
          <input type="number" step="0.01" name="opening_cash" required placeholder="Opening Drawer Cash ₹" class="rounded-lg border px-3 py-1.5 text-sm" />
          <input type="number" step="0.01" name="actual_cash" required placeholder="Counted Cash ₹" class="rounded-lg border px-3 py-1.5 text-sm" />
          <input type="text" name="notes" placeholder="Closing notes" class="rounded-lg border px-3 py-1.5 text-sm col-span-2" />
          <button type="submit" name="close_cash" value="1" class="bg-orange-500 text-white text-xs font-semibold rounded-lg py-2 col-span-2">Close Today's Cash</button>
        </form>
        <ul class="divide-y divide-slate-100 text-xs">
          <?php foreach ($closings as $cl): ?>
            <li class="py-1.5 flex justify-between"><span><?= e($cl['closing_date']) ?> (Exp: ₹<?= number_format((float)$cl['expected_cash'], 2) ?>)</span><strong>Var: ₹<?= number_format((float)$cl['variance'], 2) ?></strong></li>
          <?php endforeach; ?>
        </ul>
      </div>

      <!-- Auto Reorder PO -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 class="font-bold text-base text-blue-950">Auto-Reorder Purchase Order</h2>
        <form method="POST" class="flex gap-2">
          <?= csrfField() ?>
          <select name="supplier_id" class="flex-1 rounded-lg border px-3 py-2 text-sm bg-white">
            <?php foreach ($suppliers as $s): ?><option value="<?= (int)$s['id'] ?>"><?= e($s['name']) ?></option><?php endforeach; ?>
          </select>
          <button type="submit" name="create_po" value="1" class="bg-blue-900 text-white text-xs font-semibold px-4 rounded-lg">Generate PO</button>
        </form>
      </div>

      <!-- Physical Stock Audit -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 class="font-bold text-base text-blue-950">Physical Stock Audit Mode</h2>
        <form method="POST" class="flex flex-wrap gap-2">
          <?= csrfField() ?>
          <select name="product_id" class="flex-1 rounded-lg border px-3 py-2 text-sm bg-white">
            <?php foreach ($products as $p): ?><option value="<?= (int)$p['id'] ?>"><?= e($p['name']) ?> (Sys: <?= (float)$p['stock_qty'] ?>)</option><?php endforeach; ?>
          </select>
          <input type="number" step="0.01" name="counted_qty" required placeholder="Counted" class="w-24 rounded-lg border px-3 py-2 text-sm" />
          <button type="submit" name="submit_audit" value="1" class="bg-emerald-600 text-white text-xs font-semibold px-4 rounded-lg">Save Audit</button>
        </form>
      </div>
    </div>
  </main>
</body>
</html>
