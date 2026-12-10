<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$flash = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();

    if (isset($_POST['add_supplier'])) {
        $name = trim($_POST['name'] ?? '');
        $phone = trim($_POST['phone'] ?? '');
        $gst = trim($_POST['gst_no'] ?? '');
        $addr = trim($_POST['address'] ?? '');
        if ($name !== '' && $phone !== '') {
            $pdo->prepare("INSERT INTO suppliers (name, phone, gst_no, address) VALUES (?, ?, ?, ?)")
                ->execute([$name, $phone, $gst ?: null, $addr ?: null]);
            $flash = 'Supplier added.';
        }
    }

    // Record Purchase Entry (auto-increases stock + updates supplier payables)
    if (isset($_POST['record_purchase'])) {
        $supId = (int)($_POST['supplier_id'] ?? 0);
        $invNo = trim($_POST['supplier_invoice_no'] ?? '');
        $pDate = $_POST['purchase_date'] ?: date('Y-m-d');
        $prodId = (int)($_POST['product_id'] ?? 0);
        $qty = max(0, (float)($_POST['quantity'] ?? 0));
        $unitCost = max(0, (float)($_POST['unit_cost'] ?? 0));
        $gstPct = max(0, (float)($_POST['gst_percent'] ?? 18));
        $paid = max(0, (float)($_POST['paid_amount'] ?? 0));

        if ($supId > 0 && $prodId > 0 && $qty > 0) {
            $pdo->beginTransaction();
            try {
                $sub = round($qty * $unitCost, 2);
                $tax = round($sub * ($gstPct / 100), 2);
                $total = round($sub + $tax, 2);
                $due = max(0, $total - $paid);

                $pdo->prepare("INSERT INTO purchases (supplier_id, supplier_invoice_no, purchase_date, subtotal, tax_amount, total_amount, paid_amount, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
                    ->execute([$supId, $invNo ?: null, $pDate, $sub, $tax, $total, $paid, $auth['id']]);
                $purId = (int)$pdo->lastInsertId();

                $pdo->prepare("INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost, gst_percent, line_total) VALUES (?, ?, ?, ?, ?, ?)")
                    ->execute([$purId, $prodId, $qty, $unitCost, $gstPct, $total]);

                $curStmt = $pdo->prepare("SELECT stock_qty FROM products WHERE id = ? FOR UPDATE");
                $curStmt->execute([$prodId]);
                $oldQty = (float)$curStmt->fetchColumn();
                $newQty = $oldQty + $qty;

                $pdo->prepare("UPDATE products SET stock_qty = ?, in_stock = 1, purchase_price = ? WHERE id = ?")
                    ->execute([$newQty, $unitCost, $prodId]);
                $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reference_id, reason, created_by) VALUES (?, 'in', ?, ?, 'purchase', ?, ?, ?)")
                    ->execute([$prodId, $qty, $newQty, $purId, "Purchase #$purId ($invNo)", $auth['id']]);

                if ($due > 0) {
                    $pdo->prepare("UPDATE suppliers SET payable_balance = payable_balance + ? WHERE id = ?")
                        ->execute([$due, $supId]);
                }

                $pdo->commit();
                $flash = "Purchase #$purId recorded! Stock increased by $qty.";
            } catch (Throwable $ex) {
                $pdo->rollBack();
                $error = $ex->getMessage();
            }
        }
    }

    if (isset($_POST['pay_supplier'])) {
        $supId = (int)($_POST['supplier_id'] ?? 0);
        $amt = max(0, (float)($_POST['amount'] ?? 0));
        $mode = $_POST['payment_mode'] ?? 'bank';
        $notes = trim($_POST['notes'] ?? '');
        if ($supId > 0 && $amt > 0) {
            $pdo->beginTransaction();
            try {
                $pdo->prepare("INSERT INTO supplier_payments (supplier_id, amount, payment_mode, notes, paid_by) VALUES (?, ?, ?, ?, ?)")
                    ->execute([$supId, $amt, $mode, $notes ?: null, $auth['id']]);
                $pdo->prepare("UPDATE suppliers SET payable_balance = GREATEST(0, payable_balance - ?) WHERE id = ?")
                    ->execute([$amt, $supId]);
                $pdo->commit();
                $flash = 'Supplier payment recorded.';
            } catch (Throwable $ex) {
                $pdo->rollBack();
                $error = $ex->getMessage();
            }
        }
    }
}

$suppliers = $pdo->query("SELECT * FROM suppliers ORDER BY id ASC")->fetchAll();
$products = $pdo->query("SELECT id, name, purchase_price FROM products ORDER BY name ASC")->fetchAll();
$purchases = $pdo->query("SELECT p.*, s.name AS supplier_name FROM purchases p JOIN suppliers s ON s.id = p.supplier_id ORDER BY p.id DESC LIMIT 30")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Suppliers &amp; Purchases | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <h1 class="text-2xl font-bold"><?= at_label('Suppliers & Stock Purchases', 'सप्लायर और स्टॉक खरीद') ?></h1>

    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm"><?= e($flash) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"><?= e($error) ?></div><?php endif; ?>

    <!-- Record Purchase Entry -->
    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
      <?= csrfField() ?>
      <h2 class="font-bold text-base text-blue-950">Record Purchase Entry (Increases Stock)</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select name="supplier_id" required class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Select Supplier *</option>
          <?php foreach ($suppliers as $s): ?><option value="<?= (int)$s['id'] ?>"><?= e($s['name']) ?></option><?php endforeach; ?>
        </select>
        <input type="text" name="supplier_invoice_no" placeholder="Supplier Bill No." class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="date" name="purchase_date" value="<?= date('Y-m-d') ?>" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select name="product_id" required class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Select Product *</option>
          <?php foreach ($products as $pr): ?><option value="<?= (int)$pr['id'] ?>"><?= e($pr['name']) ?></option><?php endforeach; ?>
        </select>
        <input type="number" step="0.01" min="0.01" name="quantity" required placeholder="Quantity *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" min="0" name="unit_cost" required placeholder="Unit Cost (₹) *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" name="gst_percent" value="18" placeholder="GST %" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" min="0" name="paid_amount" value="0" placeholder="Paid Now (₹)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <button type="submit" name="record_purchase" value="1" class="bg-blue-900 text-white font-semibold px-5 py-2 rounded-xl text-sm">Save Purchase &amp; Add Stock</button>
    </form>

    <!-- Add Supplier + Suppliers Table -->
    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3">
      <?= csrfField() ?>
      <input type="text" name="name" required placeholder="New Supplier Name *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="tel" name="phone" required placeholder="Phone *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="text" name="gst_no" placeholder="GSTIN" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="text" name="address" placeholder="Address" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <button type="submit" name="add_supplier" value="1" class="bg-slate-800 text-white font-semibold rounded-lg text-sm py-2">Add Supplier</button>
    </form>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr><th class="p-3">Supplier</th><th class="p-3">Phone / GST</th><th class="p-3">Payable Balance</th><th class="p-3">Pay Supplier</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <?php foreach ($suppliers as $s): ?>
            <tr>
              <td class="p-3 font-semibold"><?= e($s['name']) ?></td>
              <td class="p-3 text-xs text-slate-600"><?= e($s['phone']) ?> | <?= e($s['gst_no'] ?? '-') ?></td>
              <td class="p-3 font-bold <?= (float)$s['payable_balance'] > 0 ? 'text-red-600' : 'text-emerald-700' ?>">&#8377;<?= number_format((float)$s['payable_balance'], 2) ?></td>
              <td class="p-3">
                <form method="POST" class="flex flex-wrap gap-1.5">
                  <?= csrfField() ?>
                  <input type="hidden" name="supplier_id" value="<?= (int)$s['id'] ?>" />
                  <input type="number" step="0.01" min="1" name="amount" required placeholder="Amount ₹" class="w-24 rounded border border-slate-300 text-xs px-2 py-1" />
                  <select name="payment_mode" class="rounded border border-slate-300 text-xs px-2 py-1 bg-white">
                    <option value="bank">Bank</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                  </select>
                  <button type="submit" name="pay_supplier" value="1" class="bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded">Pay</button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </main>
</body>
</html>
