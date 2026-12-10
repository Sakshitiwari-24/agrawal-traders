<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner', 'staff']);
$pdo = getDB();

$flash = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();

    if (isset($_POST['create_quote'])) {
        $custName = trim($_POST['customer_name'] ?? 'Walk-in Customer');
        $custPhone = trim($_POST['customer_phone'] ?? '');
        $prodId = (int)($_POST['product_id'] ?? 0);
        $qty = max(1, (float)($_POST['quantity'] ?? 1));
        $tier = $_POST['price_tier'] ?? 'retail';

        $pStmt = $pdo->prepare("SELECT p.*, u.short_label AS unit_label FROM products p LEFT JOIN units u ON u.id = p.unit_id WHERE p.id = ?");
        $pStmt->execute([$prodId]);
        $prod = $pStmt->fetch();

        if ($prod) {
            $rate = $tier === 'wholesale' ? (float)($prod['wholesale_price'] ?? $prod['selling_price']) : ($tier === 'contractor' ? (float)($prod['contractor_price'] ?? $prod['selling_price']) : (float)$prod['selling_price']);
            $sub = round($rate * $qty, 2);
            $tax = round($sub * ((float)$prod['gst_percent'] / 100), 2);
            $grand = round($sub + $tax, 2);
            $qNo = 'QT-' . date('ymd') . '-' . rand(100, 999);

            $pdo->beginTransaction();
            $pdo->prepare("INSERT INTO quotations (quote_number, customer_name, customer_phone, price_tier, subtotal, tax_amount, grand_total, status, valid_until, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'sent', DATE_ADD(CURDATE(), INTERVAL 7 DAY), ?)")
                ->execute([$qNo, $custName, $custPhone ?: null, $tier, $sub, $tax, $grand, $auth['id']]);
            $qid = (int)$pdo->lastInsertId();
            $pdo->prepare("INSERT INTO quotation_items (quotation_id, product_id, product_name, unit_label, quantity, unit_price, gst_percent, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
                ->execute([$qid, $prodId, $prod['name'], $prod['unit_label'] ?? 'pc', $qty, $rate, $prod['gst_percent'], $grand]);
            $pdo->commit();
            $flash = "Quotation $qNo created!";
        }
    }

    if (isset($_POST['convert_quote'])) {
        $qid = (int)($_POST['quote_id'] ?? 0);
        $pdo->beginTransaction();
        try {
            $q = $pdo->prepare("SELECT * FROM quotations WHERE id = ? FOR UPDATE");
            $q->execute([$qid]);
            $quote = $q->fetch();
            if (!$quote || $quote['status'] === 'converted') throw new RuntimeException('Quotation already converted.');

            $qi = $pdo->prepare("SELECT * FROM quotation_items WHERE quotation_id = ?");
            $qi->execute([$qid]);
            $qItems = $qi->fetchAll();

            $setRow = $pdo->query("SELECT invoice_prefix, next_invoice_number FROM settings LIMIT 1 FOR UPDATE")->fetch();
            $invNo = ($setRow['invoice_prefix'] ?? 'AT') . '-' . str_pad((string)($setRow['next_invoice_number'] ?? 1), 4, '0', STR_PAD_LEFT);
            $token = bin2hex(random_bytes(16));

            $pdo->prepare("INSERT INTO invoices (invoice_number, customer_name, customer_phone, subtotal, tax_amount, grand_total, paid_amount, payment_mode, price_tier, status, share_token, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'cash', ?, 'paid', ?, ?)")
                ->execute([$invNo, $quote['customer_name'], $quote['customer_phone'], $quote['subtotal'], $quote['tax_amount'], $quote['grand_total'], $quote['grand_total'], $quote['price_tier'], $token, $auth['id']]);
            $invId = (int)$pdo->lastInsertId();

            foreach ($qItems as $it) {
                $pLock = $pdo->prepare("SELECT stock_qty, purchase_price, hsn_code FROM products WHERE id = ? FOR UPDATE");
                $pLock->execute([$it['product_id']]);
                $pr = $pLock->fetch();
                $newStock = max(0, (float)$pr['stock_qty'] - (float)$it['quantity']);

                $pdo->prepare("INSERT INTO invoice_items (invoice_id, product_id, product_name, hsn_code, unit_label, quantity, unit_price, purchase_price, gst_percent, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                    ->execute([$invId, $it['product_id'], $it['product_name'], $pr['hsn_code'] ?? null, $it['unit_label'], $it['quantity'], $it['unit_price'], $pr['purchase_price'], $it['gst_percent'], $it['line_total']]);
                $pdo->prepare("UPDATE products SET stock_qty = ?, in_stock = ? WHERE id = ?")->execute([$newStock, $newStock > 0 ? 1 : 0, $it['product_id']]);
                $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reference_id, reason, created_by) VALUES (?, 'out', ?, ?, 'invoice', ?, ?, ?)")
                    ->execute([$it['product_id'], -$it['quantity'], $newStock, $invId, "Converted from {$quote['quote_number']}", $auth['id']]);
            }

            $pdo->prepare("UPDATE quotations SET status = 'converted', converted_invoice_id = ? WHERE id = ?")->execute([$invId, $qid]);
            $pdo->prepare("UPDATE settings SET next_invoice_number = next_invoice_number + 1")->execute();
            $pdo->commit();
            header("Location: invoice_print.php?id=$invId");
            exit;
        } catch (Throwable $ex) {
            $pdo->rollBack();
            $error = $ex->getMessage();
        }
    }
}

$quotes = $pdo->query("SELECT * FROM quotations ORDER BY id DESC LIMIT 50")->fetchAll();
$products = $pdo->query("SELECT id, name FROM products WHERE deleted_at IS NULL ORDER BY name ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Quotations | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-6xl mx-auto px-4 py-6 space-y-6">
    <h1 class="text-2xl font-bold">Quotations &amp; 1-Click Invoice Conversion</h1>
    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm"><?= e($flash) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"><?= e($error) ?></div><?php endif; ?>

    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3">
      <?= csrfField() ?>
      <input type="text" name="customer_name" required placeholder="Customer Name *" class="rounded-lg border px-3 py-2 text-sm" />
      <input type="tel" name="customer_phone" placeholder="Phone" class="rounded-lg border px-3 py-2 text-sm" />
      <select name="product_id" required class="rounded-lg border px-3 py-2 text-sm bg-white sm:col-span-2">
        <?php foreach ($products as $p): ?><option value="<?= (int)$p['id'] ?>"><?= e($p['name']) ?></option><?php endforeach; ?>
      </select>
      <input type="number" step="0.01" min="1" name="quantity" value="1" class="rounded-lg border px-3 py-2 text-sm" />
      <button type="submit" name="create_quote" value="1" class="bg-blue-900 text-white font-semibold rounded-lg text-sm py-2">Create Quote</button>
    </form>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr><th class="p-3">Quote #</th><th class="p-3">Customer</th><th class="p-3">Total</th><th class="p-3">Status</th><th class="p-3 text-right">Action</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <?php foreach ($quotes as $q): ?>
            <tr>
              <td class="p-3 font-bold"><?= e($q['quote_number']) ?></td>
              <td class="p-3"><?= e($q['customer_name']) ?></td>
              <td class="p-3 font-bold">&#8377;<?= number_format((float)$q['grand_total'], 2) ?></td>
              <td class="p-3 uppercase text-xs font-bold"><?= e($q['status']) ?></td>
              <td class="p-3 text-right">
                <?php if ($q['status'] !== 'converted'): ?>
                  <form method="POST" class="inline">
                    <?= csrfField() ?>
                    <input type="hidden" name="quote_id" value="<?= (int)$q['id'] ?>" />
                    <button type="submit" name="convert_quote" value="1" class="bg-orange-500 text-white text-xs font-semibold px-3 py-1 rounded-lg">Convert to Invoice</button>
                  </form>
                <?php else: ?>
                  <a href="invoice_print.php?id=<?= (int)$q['converted_invoice_id'] ?>" class="text-xs font-semibold text-blue-800 hover:underline">View Invoice</a>
                <?php endif; ?>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </main>
</body>
</html>
