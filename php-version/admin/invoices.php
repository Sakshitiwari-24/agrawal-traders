<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner', 'staff']);
$pdo = getDB();

$flash = '';
$error = '';

// Void Bill (never hard-delete; restores stock + logs audit) OR Sales Return
if ($_SERVER['REQUEST_METHOD'] === 'POST' && (isset($_POST['void_invoice']) || isset($_POST['return_invoice']))) {
    verifyCsrf();
    $invId = (int)($_POST['invoice_id'] ?? 0);
    $isVoid = isset($_POST['void_invoice']);
    $reason = trim($_POST['reason'] ?? ($isVoid ? 'Voided by admin' : 'Customer return'));

    if ($isVoid && !isOwner()) {
        $error = 'Only Owner can void an invoice.';
    } else {
        $pdo->beginTransaction();
        try {
            $invStmt = $pdo->prepare("SELECT * FROM invoices WHERE id = ? FOR UPDATE");
            $invStmt->execute([$invId]);
            $inv = $invStmt->fetch();
            if (!$inv || in_array($inv['status'], ['returned', 'void'], true)) {
                throw new RuntimeException('Invoice not found or already voided/returned.');
            }

            $itemsStmt = $pdo->prepare("SELECT * FROM invoice_items WHERE invoice_id = ?");
            $itemsStmt->execute([$invId]);
            $lines = $itemsStmt->fetchAll();

            $stockLock = $pdo->prepare("SELECT stock_qty FROM products WHERE id = ? FOR UPDATE");
            $stockUpd = $pdo->prepare("UPDATE products SET stock_qty = ?, in_stock = 1 WHERE id = ?");
            $movStmt = $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reference_id, reason, created_by) VALUES (?, 'return', ?, ?, ?, ?, ?, ?)");

            if (!$isVoid) {
                $creditNo = 'CRN-' . str_pad((string)$invId, 4, '0', STR_PAD_LEFT);
                $pdo->prepare("INSERT INTO sales_returns (credit_note_number, invoice_id, total_refund, reason, created_by) VALUES (?, ?, ?, ?, ?)")
                    ->execute([$creditNo, $invId, $inv['grand_total'], $reason, $auth['id']]);
                $refId = (int)$pdo->lastInsertId();
                $refType = 'credit_note';
                $retItemStmt = $pdo->prepare("INSERT INTO sales_return_items (return_id, product_id, quantity, refund_amount) VALUES (?, ?, ?, ?)");
            } else {
                $refId = $invId;
                $refType = 'void_invoice';
            }

            foreach ($lines as $l) {
                if (!$isVoid) {
                    $retItemStmt->execute([$refId, $l['product_id'], $l['quantity'], $l['line_total']]);
                }
                $stockLock->execute([$l['product_id']]);
                $oldQty = (float)$stockLock->fetchColumn();
                $newQty = $oldQty + (float)$l['quantity'];
                $stockUpd->execute([$newQty, $l['product_id']]);
                $movStmt->execute([$l['product_id'], $l['quantity'], $newQty, $refType, $refId, ($isVoid ? "Void {$inv['invoice_number']}: $reason" : "Return ({$inv['invoice_number']})"), $auth['id']]);
            }

            $unpaidPortion = max(0, (float)$inv['grand_total'] - (float)$inv['paid_amount']);
            if ($unpaidPortion > 0 && !empty($inv['customer_id'])) {
                $pdo->prepare("UPDATE customers SET outstanding_balance = GREATEST(0, outstanding_balance - ?) WHERE id = ?")
                    ->execute([$unpaidPortion, $inv['customer_id']]);
            }

            if ($isVoid) {
                $pdo->prepare("UPDATE invoices SET status = 'void', void_reason = ?, voided_at = NOW(), voided_by = ? WHERE id = ?")
                    ->execute([$reason, $auth['id'], $invId]);
                logAudit($pdo, 'void_invoice', 'invoices', $invId, ['status' => $inv['status']], ['status' => 'void', 'reason' => $reason]);
                $flash = "Invoice {$inv['invoice_number']} voided and stock restored.";
            } else {
                $pdo->prepare("UPDATE invoices SET status = 'returned' WHERE id = ?")->execute([$invId]);
                logAudit($pdo, 'return_invoice', 'invoices', $invId, ['status' => $inv['status']], ['status' => 'returned', 'reason' => $reason]);
                $flash = "Credit Note created for {$inv['invoice_number']} and stock restored.";
            }

            $pdo->commit();
        } catch (Throwable $ex) {
            $pdo->rollBack();
            $error = $ex->getMessage();
        }
    }
}

$invoices = $pdo->query("SELECT * FROM invoices ORDER BY id DESC LIMIT 100")->fetchAll();
$appUrl = rtrim((string)(getenv('APP_URL') ?: ''), '/');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoices &amp; Returns | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Invoices, Voids &amp; Credit Notes</h1>
      <a href="pos.php" class="bg-orange-500 text-white text-sm font-semibold px-4 py-2 rounded-xl">+ New POS Bill</a>
    </div>

    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm"><?= e($flash) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"><?= e($error) ?></div><?php endif; ?>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500">
            <tr><th class="p-3">Invoice #</th><th class="p-3">Customer</th><th class="p-3">Total</th><th class="p-3">Paid / Mode</th><th class="p-3">Status</th><th class="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <?php foreach ($invoices as $inv): ?>
              <?php
                $shareUrl = ($appUrl ?: '') . '../invoice_view.php?token=' . urlencode((string)($inv['share_token'] ?? ''));
                $waLink = !empty($inv['share_token']) ? buildWhatsAppUrl("Hello {$inv['customer_name']}, here is your invoice {$inv['invoice_number']} from " . SHOP_NAME . " (₹" . number_format((float)$inv['grand_total'], 2) . "): " . $shareUrl) : '';
              ?>
              <tr class="<?= $inv['status'] === 'void' ? 'opacity-50 bg-red-50/40' : '' ?>">
                <td class="p-3 font-bold text-blue-950"><?= e($inv['invoice_number']) ?><div class="text-[11px] text-slate-400 font-normal"><?= e($inv['created_at']) ?></div></td>
                <td class="p-3"><?= e($inv['customer_name']) ?></td>
                <td class="p-3 font-bold">&#8377;<?= number_format((float)$inv['grand_total'], 2) ?></td>
                <td class="p-3 text-xs">&#8377;<?= number_format((float)$inv['paid_amount'], 2) ?> (<?= strtoupper(e($inv['payment_mode'])) ?>)</td>
                <td class="p-3 uppercase text-xs font-bold">
                  <?= e($inv['status']) ?>
                  <?php if (!empty($inv['void_reason'])): ?>
                    <div class="text-[10px] text-red-600 normal-case"><?= e($inv['void_reason']) ?></div>
                  <?php endif; ?>
                </td>
                <td class="p-3 text-right space-x-2 whitespace-nowrap">
                  <a href="invoice_print.php?id=<?= (int)$inv['id'] ?>&format=a4" class="text-xs font-semibold text-blue-800 hover:underline">A4</a>
                  <a href="invoice_print.php?id=<?= (int)$inv['id'] ?>&format=80mm" class="text-xs font-semibold text-slate-700 hover:underline">80mm</a>
                  <?php if ($waLink): ?>
                    <a href="<?= e($waLink) ?>" target="_blank" class="text-xs font-semibold text-emerald-700 hover:underline">WhatsApp</a>
                  <?php endif; ?>
                  <?php if (!in_array($inv['status'], ['returned', 'void'], true)): ?>
                    <form method="POST" class="inline" onsubmit="return confirm('Create credit note & restore stock?');">
                      <?= csrfField() ?>
                      <input type="hidden" name="invoice_id" value="<?= (int)$inv['id'] ?>" />
                      <button type="submit" name="return_invoice" value="1" class="text-xs font-semibold text-amber-700 hover:underline">Return</button>
                    </form>
                    <?php if (isOwner()): ?>
                      <form method="POST" class="inline" onsubmit="const r = prompt('Enter reason to VOID this bill:'); if (!r) return false; this.reason.value = r; return true;">
                        <?= csrfField() ?>
                        <input type="hidden" name="invoice_id" value="<?= (int)$inv['id'] ?>" />
                        <input type="hidden" name="reason" value="" />
                        <button type="submit" name="void_invoice" value="1" class="text-xs font-semibold text-red-600 hover:underline">Void</button>
                      </form>
                    <?php endif; ?>
                  <?php endif; ?>
                </td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    </div>
  </main>
</body>
</html>
