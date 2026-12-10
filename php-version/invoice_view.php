<?php
require_once __DIR__ . '/config/config.php';
$pdo = getDB();
$settings = getShopSettings();

$token = trim($_GET['token'] ?? '');
if ($token === '') {
    http_response_code(404);
    exit('Invalid invoice link.');
}

$stmt = $pdo->prepare("SELECT * FROM invoices WHERE share_token = ? LIMIT 1");
$stmt->execute([$token]);
$inv = $stmt->fetch();
if (!$inv) {
    http_response_code(404);
    exit('Invoice not found.');
}

$itemStmt = $pdo->prepare("SELECT * FROM invoice_items WHERE invoice_id = ?");
$itemStmt->execute([$inv['id']]);
$items = $itemStmt->fetchAll();

$isIgst = ($inv['tax_type'] ?? 'cgst_sgst') === 'igst';
$cgst = round(((float)$inv['tax_amount']) / 2, 2);
$sgst = round(((float)$inv['tax_amount']) - $cgst, 2);
$upiId = $settings['upi_id'] ?? 'agrawaltraders@upi';
$upiUri = "upi://pay?pa=" . rawurlencode($upiId) . "&pn=" . rawurlencode($settings['shop_name']) . "&am=" . number_format((float)$inv['grand_total'], 2, '.', '') . "&cu=INR&tn=" . rawurlencode("Bill " . $inv['invoice_number']);
$qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" . rawurlencode($upiUri);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice <?= e($inv['invoice_number']) ?> | <?= e($settings['shop_name']) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>@media print { .no-print { display: none !important; } }</style>
</head>
<body class="bg-slate-100 text-slate-900 p-4">
  <div class="no-print max-w-3xl mx-auto mb-4 flex justify-end">
    <button onclick="window.print()" class="bg-orange-500 text-white text-xs font-semibold px-4 py-2 rounded-lg">Print / Save PDF</button>
  </div>
  <div class="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6 text-sm">
    <div class="flex justify-between items-start border-b pb-4">
      <div>
        <h1 class="text-2xl font-bold text-blue-950"><?= e($settings['shop_name']) ?></h1>
        <p class="text-xs text-slate-600"><?= e($settings['address']) ?></p>
        <p class="text-xs text-slate-600">Ph: <?= e($settings['phone']) ?> | GSTIN: <?= e($settings['gst_no']) ?></p>
      </div>
      <div class="text-right">
        <div class="text-xs font-bold uppercase text-orange-600">Tax Invoice</div>
        <div class="text-xl font-bold"><?= e($inv['invoice_number']) ?></div>
        <div class="text-xs text-slate-500"><?= date('d M Y', strtotime($inv['created_at'])) ?></div>
      </div>
    </div>

    <div class="text-xs bg-slate-50 p-3 rounded-lg flex justify-between">
      <div><strong>Billed To:</strong> <?= e($inv['customer_name']) ?> <?= $inv['customer_gstin'] ? '(GSTIN: ' . e($inv['customer_gstin']) . ')' : '' ?></div>
      <div><strong>Status:</strong> <?= strtoupper(e($inv['status'])) ?></div>
    </div>

    <table class="w-full text-xs border border-slate-200">
      <thead class="bg-slate-100">
        <tr><th class="p-2 text-left">Item</th><th class="p-2 text-left">HSN</th><th class="p-2 text-right">Qty</th><th class="p-2 text-right">Rate</th><th class="p-2 text-right">GST</th><th class="p-2 text-right">Total</th></tr>
      </thead>
      <tbody class="divide-y">
        <?php foreach ($items as $it): ?>
          <tr>
            <td class="p-2 font-medium"><?= e($it['product_name']) ?></td>
            <td class="p-2"><?= e($it['hsn_code'] ?? '-') ?></td>
            <td class="p-2 text-right"><?= (float)$it['quantity'] ?> <?= e($it['unit_label']) ?></td>
            <td class="p-2 text-right">&#8377;<?= number_format((float)$it['unit_price'], 2) ?></td>
            <td class="p-2 text-right"><?= (float)$it['gst_percent'] ?>%</td>
            <td class="p-2 text-right font-semibold">&#8377;<?= number_format((float)$it['line_total'], 2) ?></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>

    <div class="flex flex-wrap justify-between items-center gap-4">
      <div class="text-center border rounded-xl p-2 bg-slate-50">
        <img src="<?= e($qrUrl) ?>" alt="UPI QR" class="w-28 h-28 mx-auto" />
        <div class="text-[10px] font-semibold mt-1">Scan to Pay &#8377;<?= number_format((float)$inv['grand_total'], 2) ?></div>
      </div>
      <div class="w-64 space-y-1 text-xs">
        <div class="flex justify-between"><span>Taxable:</span><span>&#8377;<?= number_format((float)$inv['subtotal'], 2) ?></span></div>
        <?php if ($isIgst): ?>
          <div class="flex justify-between"><span>IGST:</span><span>&#8377;<?= number_format((float)$inv['tax_amount'], 2) ?></span></div>
        <?php else: ?>
          <div class="flex justify-between"><span>CGST:</span><span>&#8377;<?= number_format($cgst, 2) ?></span></div>
          <div class="flex justify-between"><span>SGST:</span><span>&#8377;<?= number_format($sgst, 2) ?></span></div>
        <?php endif; ?>
        <div class="flex justify-between text-base font-bold text-blue-950 border-t pt-1">
          <span>Grand Total:</span><span>&#8377;<?= number_format((float)$inv['grand_total'], 2) ?></span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>
