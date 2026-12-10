<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner', 'staff']);
$pdo = getDB();
$settings = getShopSettings();

$id = (int)($_GET['id'] ?? 0);
$format = ($_GET['format'] ?? 'a4') === '80mm' ? '80mm' : 'a4';

$stmt = $pdo->prepare("SELECT * FROM invoices WHERE id = ? LIMIT 1");
$stmt->execute([$id]);
$inv = $stmt->fetch();
if (!$inv) {
    exit('Invoice not found.');
}

$itemStmt = $pdo->prepare("SELECT * FROM invoice_items WHERE invoice_id = ?");
$itemStmt->execute([$id]);
$items = $itemStmt->fetchAll();

$isIgst = ($inv['tax_type'] ?? 'cgst_sgst') === 'igst';
$cgst = round(((float)$inv['tax_amount']) / 2, 2);
$sgst = round(((float)$inv['tax_amount']) - $cgst, 2);
$upiId = $settings['upi_id'] ?? 'agrawaltraders@upi';
$upiUri = "upi://pay?pa=" . rawurlencode($upiId) . "&pn=" . rawurlencode($settings['shop_name']) . "&am=" . number_format((float)$inv['grand_total'], 2, '.', '') . "&cu=INR&tn=" . rawurlencode("Bill " . $inv['invoice_number']);
$qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" . rawurlencode($upiUri);

$appUrl = rtrim((string)(getenv('APP_URL') ?: ''), '/');
$shareUrl = ($appUrl ?: '') . '/invoice_view.php?token=' . urlencode((string)($inv['share_token'] ?? ''));
$waUrl = !empty($inv['share_token'])
    ? buildWhatsAppUrl("Hello {$inv['customer_name']}, your invoice {$inv['invoice_number']} from {$settings['shop_name']} (₹" . number_format((float)$inv['grand_total'], 2) . ") is ready: $shareUrl")
    : '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice <?= e($inv['invoice_number']) ?> | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    @media print {
      .no-print { display: none !important; }
      body { background: #fff !important; }
      <?php if ($format === '80mm'): ?>
      @page { size: 80mm auto; margin: 4mm; }
      .receipt-box { width: 72mm !important; max-width: 72mm !important; border: none !important; box-shadow: none !important; padding: 0 !important; }
      <?php else: ?>
      @page { size: A4; margin: 12mm; }
      .receipt-box { border: none !important; box-shadow: none !important; }
      <?php endif; ?>
    }
  </style>
</head>
<body class="bg-slate-100 text-slate-900 p-4">
  <div class="no-print max-w-3xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
    <div class="flex gap-2 text-xs font-semibold">
      <a href="?id=<?= $id ?>&format=a4" class="px-3 py-1.5 rounded-lg <?= $format === 'a4' ? 'bg-blue-900 text-white' : 'bg-slate-100' ?>">A4 Invoice</a>
      <a href="?id=<?= $id ?>&format=80mm" class="px-3 py-1.5 rounded-lg <?= $format === '80mm' ? 'bg-blue-900 text-white' : 'bg-slate-100' ?>">80mm Thermal</a>
    </div>
    <div class="flex flex-wrap gap-2">
      <button onclick="window.print()" class="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg">Print / Save PDF</button>
      <?php if ($waUrl): ?>
        <a href="<?= e($waUrl) ?>" target="_blank" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg">Share on WhatsApp</a>
      <?php endif; ?>
      <a href="pos.php" class="bg-blue-900 text-white text-xs font-semibold px-4 py-2 rounded-lg">New Bill</a>
      <a href="invoices.php" class="border border-slate-300 text-xs font-semibold px-3 py-2 rounded-lg">All Bills</a>
    </div>
  </div>

  <?php if ($format === '80mm'): ?>
    <div class="receipt-box mx-auto bg-white border border-slate-200 p-4 w-[80mm] font-mono text-xs space-y-2">
      <div class="text-center border-b border-dashed border-slate-400 pb-2">
        <div class="font-bold text-sm"><?= e($settings['shop_name']) ?></div>
        <div><?= e($settings['address']) ?></div>
        <div>Ph: <?= e($settings['phone']) ?> | GST: <?= e($settings['gst_no']) ?></div>
      </div>
      <div class="flex justify-between">
        <span>Bill: <strong><?= e($inv['invoice_number']) ?></strong></span>
        <span><?= date('d/m/y H:i', strtotime($inv['created_at'])) ?></span>
      </div>
      <div>Cust: <?= e($inv['customer_name']) ?></div>
      <table class="w-full border-t border-b border-dashed border-slate-400 my-1">
        <thead><tr class="text-left"><th>Item</th><th class="text-right">Qty</th><th class="text-right">Amt</th></tr></thead>
        <tbody>
          <?php foreach ($items as $it): ?>
            <tr>
              <td class="py-0.5"><?= e($it['product_name']) ?></td>
              <td class="text-right"><?= (float)$it['quantity'] ?></td>
              <td class="text-right"><?= number_format((float)$it['line_total'], 2) ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
      <div class="space-y-0.5 text-right">
        <div>Sub: <?= number_format((float)$inv['subtotal'], 2) ?></div>
        <div><?= $isIgst ? 'IGST' : 'CGST+SGST' ?>: <?= number_format((float)$inv['tax_amount'], 2) ?></div>
        <div class="font-bold text-sm border-t border-dashed border-slate-400 pt-1">TOTAL: ₹<?= number_format((float)$inv['grand_total'], 2) ?></div>
      </div>
      <div class="text-center pt-2">
        <img src="<?= e($qrUrl) ?>" alt="UPI QR" class="w-24 h-24 mx-auto" />
        <div class="text-[10px]">Scan &amp; Pay via UPI</div>
      </div>
    </div>
  <?php else: ?>
    <div class="receipt-box max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-8 shadow-sm space-y-6 text-sm">
      <div class="flex justify-between items-start border-b border-slate-200 pb-4">
        <div>
          <?php if (!empty($settings['logo_url'])): ?>
            <img src="<?= e($settings['logo_url']) ?>" alt="Logo" class="h-12 mb-2" />
          <?php endif; ?>
          <h1 class="text-2xl font-bold text-blue-950"><?= e($settings['shop_name']) ?></h1>
          <p class="text-xs text-slate-600"><?= e($settings['address']) ?></p>
          <p class="text-xs text-slate-600">Phone: <?= e($settings['phone']) ?> | GSTIN: <?= e($settings['gst_no']) ?></p>
        </div>
        <div class="text-right">
          <div class="text-xs uppercase font-bold text-orange-600">GST Tax Invoice</div>
          <div class="text-xl font-bold text-slate-900"><?= e($inv['invoice_number']) ?></div>
          <div class="text-xs text-slate-500">Date: <?= date('d M Y, h:i A', strtotime($inv['created_at'])) ?></div>
          <div class="text-xs font-semibold uppercase mt-1">Status: <?= e($inv['status']) ?></div>
        </div>
      </div>

      <div class="flex justify-between text-xs bg-slate-50 p-3 rounded-lg">
        <div>
          <strong>Billed To:</strong> <?= e($inv['customer_name']) ?>
          <?= $inv['customer_phone'] ? '(' . e($inv['customer_phone']) . ')' : '' ?>
          <?= !empty($inv['customer_gstin']) ? ' | <strong>GSTIN:</strong> ' . e($inv['customer_gstin']) : '' ?>
        </div>
        <div><strong>Payment:</strong> <?= strtoupper(e($inv['payment_mode'])) ?> (<?= ucfirst(e($inv['price_tier'] ?? 'retail')) ?>)</div>
      </div>

      <table class="w-full text-xs border border-slate-200">
        <thead class="bg-slate-100 text-slate-700">
          <tr>
            <th class="p-2 text-left">#</th>
            <th class="p-2 text-left">Item Description</th>
            <th class="p-2 text-left">HSN</th>
            <th class="p-2 text-right">Qty</th>
            <th class="p-2 text-right">Rate</th>
            <th class="p-2 text-right">GST</th>
            <th class="p-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          <?php foreach ($items as $idx => $it): ?>
            <tr>
              <td class="p-2"><?= $idx + 1 ?></td>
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

      <div class="flex justify-between items-center">
        <div class="text-center border rounded-xl p-2.5 bg-slate-50">
          <img src="<?= e($qrUrl) ?>" alt="UPI Payment QR" class="w-28 h-28 mx-auto" />
          <div class="text-[10px] font-semibold mt-1">UPI QR: &#8377;<?= number_format((float)$inv['grand_total'], 2) ?></div>
        </div>
        <div class="w-64 space-y-1 text-xs">
          <div class="flex justify-between"><span>Taxable Subtotal:</span><span>&#8377;<?= number_format((float)$inv['subtotal'], 2) ?></span></div>
          <?php if ($isIgst): ?>
            <div class="flex justify-between"><span>IGST:</span><span>&#8377;<?= number_format((float)$inv['tax_amount'], 2) ?></span></div>
          <?php else: ?>
            <div class="flex justify-between"><span>CGST:</span><span>&#8377;<?= number_format($cgst, 2) ?></span></div>
            <div class="flex justify-between"><span>SGST:</span><span>&#8377;<?= number_format($sgst, 2) ?></span></div>
          <?php endif; ?>
          <?php if ((float)$inv['discount_amount'] > 0): ?>
            <div class="flex justify-between text-red-600"><span>Discount:</span><span>-&#8377;<?= number_format((float)$inv['discount_amount'], 2) ?></span></div>
          <?php endif; ?>
          <div class="flex justify-between text-base font-bold text-blue-950 border-t border-slate-300 pt-1.5">
            <span>Grand Total:</span><span>&#8377;<?= number_format((float)$inv['grand_total'], 2) ?></span>
          </div>
          <div class="flex justify-between text-emerald-700 font-semibold">
            <span>Paid:</span><span>&#8377;<?= number_format((float)$inv['paid_amount'], 2) ?></span>
          </div>
        </div>
      </div>

      <div class="border-t border-slate-200 pt-4 text-xs text-slate-500 flex justify-between items-end">
        <div class="max-w-md"><?= e($settings['invoice_footer']) ?></div>
        <div class="text-right font-semibold text-slate-700">Authorized Signatory<br /><?= e($settings['shop_name']) ?></div>
      </div>
    </div>
  <?php endif; ?>
</body>
</html>
