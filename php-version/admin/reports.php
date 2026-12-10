<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$from = $_GET['from'] ?? date('Y-m-01');
$to = $_GET['to'] ?? date('Y-m-d');

$stmt = $pdo->prepare("
    SELECT i.invoice_number, i.created_at, i.customer_name, i.customer_gstin, i.payment_mode, i.tax_type, i.subtotal, i.tax_amount, i.grand_total,
           COALESCE(SUM((ii.unit_price - ii.purchase_price) * ii.quantity - ii.discount_amount), 0) AS profit
    FROM invoices i
    LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
    WHERE DATE(i.created_at) BETWEEN ? AND ? AND i.status NOT IN ('returned', 'void')
    GROUP BY i.id
    ORDER BY i.id DESC
");
$stmt->execute([$from, $to]);
$salesRows = $stmt->fetchAll();

if (isset($_GET['export']) && $_GET['export'] === 'csv') {
    header('Content-Type: text/csv');
    header("Content-Disposition: attachment; filename=\"sales-report-$from-to-$to.csv\"");
    $out = fopen('php://output', 'w');
    fputcsv($out, ['Invoice #', 'Date', 'Customer', 'GSTIN', 'Mode', 'Taxable', 'GST', 'Grand Total', 'Profit']);
    foreach ($salesRows as $r) {
        fputcsv($out, [
            $r['invoice_number'], $r['created_at'], $r['customer_name'], $r['customer_gstin'], $r['payment_mode'],
            $r['subtotal'], $r['tax_amount'], $r['grand_total'], $r['profit'],
        ]);
    }
    fclose($out);
    exit;
}

if (isset($_GET['export']) && $_GET['export'] === 'gst') {
    header('Content-Type: text/csv');
    header("Content-Disposition: attachment; filename=\"gst-sales-report-$from-to-$to.csv\"");
    $out = fopen('php://output', 'w');
    fputcsv($out, ['Invoice #', 'Date', 'Customer', 'Customer GSTIN', 'Tax Type', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Invoice Total']);
    foreach ($salesRows as $r) {
        $isIgst = ($r['tax_type'] ?? 'cgst_sgst') === 'igst';
        $cgst = $isIgst ? 0 : round(((float)$r['tax_amount']) / 2, 2);
        $sgst = $isIgst ? 0 : round(((float)$r['tax_amount']) - $cgst, 2);
        $igst = $isIgst ? (float)$r['tax_amount'] : 0;
        fputcsv($out, [
            $r['invoice_number'], $r['created_at'], $r['customer_name'], $r['customer_gstin'] ?: 'URD',
            strtoupper($r['tax_type'] ?? 'cgst_sgst'), $r['subtotal'], $cgst, $sgst, $igst, $r['grand_total'],
        ]);
    }
    fclose($out);
    exit;
}

// Dead Stock Report (no sales in last 30 days)
$deadDays = max(1, (int)($_GET['dead_days'] ?? 30));
$deadStmt = $pdo->prepare("
    SELECT p.id, p.name, p.sku, p.stock_qty, p.purchase_price
    FROM products p
    WHERE p.deleted_at IS NULL AND p.stock_qty > 0
      AND p.id NOT IN (
        SELECT DISTINCT ii.product_id FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        WHERE i.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) AND i.status NOT IN ('returned', 'void')
      )
    ORDER BY p.stock_qty DESC LIMIT 30
");
$deadStmt->execute([$deadDays]);
$deadStock = $deadStmt->fetchAll();

$totalSales = array_sum(array_column($salesRows, 'grand_total'));
$totalProfit = array_sum(array_column($salesRows, 'profit'));
$totalTax = array_sum(array_column($salesRows, 'tax_amount'));
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sales, GST &amp; Dead Stock Reports | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>@media print { .no-print { display: none !important; } }</style>
</head>
<body class="bg-slate-50 text-slate-900">
  <div class="no-print"><?php require_once __DIR__ . '/../includes/admin_nav.php'; ?></div>

  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Sales, GST &amp; Dead Stock Reports</h1>
      <div class="no-print flex flex-wrap gap-2 items-center">
        <form method="GET" class="flex flex-wrap gap-2 items-center">
          <input type="date" name="from" value="<?= e($from) ?>" class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
          <span class="text-xs text-slate-500">to</span>
          <input type="date" name="to" value="<?= e($to) ?>" class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
          <button type="submit" class="bg-blue-900 text-white text-xs font-semibold px-4 py-2 rounded-lg">Apply</button>
        </form>
        <a href="?from=<?= e($from) ?>&to=<?= e($to) ?>&export=csv" class="bg-emerald-600 text-white text-xs font-semibold px-3 py-2 rounded-lg">Sales CSV</a>
        <a href="?from=<?= e($from) ?>&to=<?= e($to) ?>&export=gst" class="bg-indigo-700 text-white text-xs font-semibold px-3 py-2 rounded-lg">GST Report CSV</a>
        <button onclick="window.print()" class="bg-orange-500 text-white text-xs font-semibold px-3 py-2 rounded-lg">Save PDF</button>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="bg-white border border-slate-200 rounded-xl p-5"><p class="text-xs text-slate-500">Total Sales</p><p class="text-2xl font-bold text-blue-900">&#8377;<?= number_format((float)$totalSales, 2) ?></p></div>
      <div class="bg-white border border-slate-200 rounded-xl p-5"><p class="text-xs text-slate-500">Total GST Collected</p><p class="text-2xl font-bold text-slate-900">&#8377;<?= number_format((float)$totalTax, 2) ?></p></div>
      <div class="bg-white border border-slate-200 rounded-xl p-5"><p class="text-xs text-slate-500">Gross Profit</p><p class="text-2xl font-bold text-emerald-700">&#8377;<?= number_format((float)$totalProfit, 2) ?></p></div>
    </div>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr><th class="p-3">Invoice #</th><th class="p-3">Date</th><th class="p-3">Customer</th><th class="p-3">Tax Type</th><th class="p-3 text-right">GST</th><th class="p-3 text-right">Total</th><th class="p-3 text-right">Profit</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <?php foreach ($salesRows as $r): ?>
            <tr>
              <td class="p-3 font-semibold"><?= e($r['invoice_number']) ?></td>
              <td class="p-3 text-xs text-slate-500"><?= e($r['created_at']) ?></td>
              <td class="p-3"><?= e($r['customer_name']) ?></td>
              <td class="p-3 uppercase text-xs"><?= e($r['tax_type'] ?? 'cgst_sgst') ?></td>
              <td class="p-3 text-right">&#8377;<?= number_format((float)$r['tax_amount'], 2) ?></td>
              <td class="p-3 text-right font-bold">&#8377;<?= number_format((float)$r['grand_total'], 2) ?></td>
              <td class="p-3 text-right font-semibold text-emerald-700">&#8377;<?= number_format((float)$r['profit'], 2) ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>

    <!-- Dead Stock Report -->
    <div class="bg-white border border-slate-200 rounded-xl p-5">
      <h2 class="font-bold text-base mb-3">Dead Stock Report (No Sales in Last <?= $deadDays ?> Days)</h2>
      <ul class="divide-y divide-slate-100 text-sm">
        <?php foreach ($deadStock as $ds): ?>
          <li class="py-2 flex justify-between">
            <span><?= e($ds['name']) ?> <span class="text-xs text-slate-400">(<?= e($ds['sku'] ?? '-') ?>)</span></span>
            <span class="font-semibold text-amber-700">Stock: <?= (float)$ds['stock_qty'] ?> (Val: &#8377;<?= number_format((float)$ds['stock_qty'] * (float)$ds['purchase_price'], 2) ?>)</span>
          </li>
        <?php endforeach; ?>
      </ul>
    </div>
  </main>
</body>
</html>
