<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

// Update Enquiry Status
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['update_enquiry_status'])) {
    verifyCsrf();
    $eid = (int)$_POST['enquiry_id'];
    $status = $_POST['status'] ?? 'New';
    if (in_array($status, ['New', 'Contacted', 'Quoted', 'Closed'], true)) {
        $pdo->prepare("UPDATE enquiries SET status = ? WHERE id = ?")->execute([$status, $eid]);
    }
    header('Location: index.php#enquiries');
    exit;
}

if (isset($_GET['export_csv'])) {
    header('Content-Type: text/csv');
    header('Content-Disposition: attachment; filename="enquiries-export.csv"');
    $out = fopen('php://output', 'w');
    fputcsv($out, ['ID', 'Name', 'Phone', 'Type', 'Message', 'Status', 'Source', 'Created At']);
    foreach ($pdo->query("SELECT id, customer_name, phone, customer_type, message, status, source, created_at FROM enquiries ORDER BY id DESC") as $row) {
        fputcsv($out, $row);
    }
    fclose($out);
    exit;
}

// Dashboard KPIs
$todaySales = (float)$pdo->query("SELECT COALESCE(SUM(grand_total), 0) FROM invoices WHERE DATE(created_at) = CURDATE() AND status <> 'returned'")->fetchColumn();
$monthSales = (float)$pdo->query("SELECT COALESCE(SUM(grand_total), 0) FROM invoices WHERE YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE()) AND status <> 'returned'")->fetchColumn();
$monthProfit = (float)$pdo->query("
    SELECT COALESCE(SUM((ii.unit_price - ii.purchase_price) * ii.quantity - ii.discount_amount), 0)
    FROM invoice_items ii
    JOIN invoices i ON i.id = ii.invoice_id
    WHERE YEAR(i.created_at) = YEAR(CURDATE()) AND MONTH(i.created_at) = MONTH(CURDATE()) AND i.status NOT IN ('returned', 'void')
")->fetchColumn();
$monthExpenses = 0.0;
try {
    $monthExpenses = (float)$pdo->query("SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE YEAR(expense_date) = YEAR(CURDATE()) AND MONTH(expense_date) = MONTH(CURDATE())")->fetchColumn();
} catch (Throwable $e) {}
$netProfit = $monthProfit - $monthExpenses;
$stockValuation = (float)$pdo->query("SELECT COALESCE(SUM(stock_qty * purchase_price), 0) FROM products WHERE stock_qty > 0")->fetchColumn();

$lowStockItems = $pdo->query("SELECT id, name, stock_qty, min_stock_level FROM products WHERE stock_qty <= min_stock_level ORDER BY stock_qty ASC LIMIT 10")->fetchAll();
$topSelling = $pdo->query("
    SELECT ii.product_name, SUM(ii.quantity) AS total_qty, SUM(ii.line_total) AS total_rev
    FROM invoice_items ii
    JOIN invoices i ON i.id = ii.invoice_id
    WHERE i.status <> 'returned'
    GROUP BY ii.product_id, ii.product_name
    ORDER BY total_qty DESC LIMIT 5
")->fetchAll();
$enquiries = $pdo->query("SELECT * FROM enquiries ORDER BY id DESC LIMIT 15")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Owner Dashboard | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>

  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold"><?= at_label('Owner Dashboard', 'व्यापार डैशबोर्ड') ?></h1>
      <div class="flex gap-2">
        <a href="pos.php" class="bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow">+ Open POS Billing</a>
        <a href="items.php" class="bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold px-4 py-2.5 rounded-xl">Manage Stock</a>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <p class="text-xs text-slate-500"><?= at_label("Today's Sales", 'आज की बिक्री') ?></p>
        <p class="text-2xl sm:text-3xl font-bold text-blue-900 mt-1">&#8377;<?= number_format($todaySales, 2) ?></p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <p class="text-xs text-slate-500"><?= at_label('Monthly Sales', 'मासिक बिक्री') ?></p>
        <p class="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">&#8377;<?= number_format($monthSales, 2) ?></p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <p class="text-xs text-slate-500"><?= at_label('Monthly Net Profit', 'मासिक शुद्ध मुनाफा') ?></p>
        <p class="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">&#8377;<?= number_format($netProfit, 2) ?></p>
        <p class="text-[11px] text-slate-400">Gross: &#8377;<?= number_format($monthProfit, 0) ?> - Exp: &#8377;<?= number_format($monthExpenses, 0) ?></p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <p class="text-xs text-slate-500"><?= at_label('Stock Valuation (Cost)', 'स्टॉक मूल्य') ?></p>
        <p class="text-2xl sm:text-3xl font-bold text-orange-600 mt-1">&#8377;<?= number_format($stockValuation, 2) ?></p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Low Stock Alerts -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div class="flex items-center justify-between mb-3">
          <h2 class="font-bold text-base text-slate-900">Low Stock &amp; Out-of-Stock Alerts</h2>
          <a href="items.php?filter=low" class="text-xs font-semibold text-blue-800 hover:underline">View All &rarr;</a>
        </div>
        <?php if (empty($lowStockItems)): ?>
          <p class="text-sm text-emerald-700">All items are sufficiently stocked!</p>
        <?php else: ?>
          <ul class="divide-y divide-slate-100 text-sm">
            <?php foreach ($lowStockItems as $ls): ?>
              <li class="py-2 flex justify-between items-center">
                <span class="font-medium"><?= e($ls['name']) ?></span>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold <?= (float)$ls['stock_qty'] <= 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800' ?>">
                  <?= (float)$ls['stock_qty'] ?> (Min <?= (float)$ls['min_stock_level'] ?>)
                </span>
              </li>
            <?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>

      <!-- Top Selling Items -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div class="flex items-center justify-between mb-3">
          <h2 class="font-bold text-base text-slate-900">Top Selling Items</h2>
          <a href="reports.php" class="text-xs font-semibold text-blue-800 hover:underline">Full Reports &rarr;</a>
        </div>
        <?php if (empty($topSelling)): ?>
          <p class="text-sm text-slate-500">No sales recorded yet. Create a bill in POS Billing.</p>
        <?php else: ?>
          <ul class="divide-y divide-slate-100 text-sm">
            <?php foreach ($topSelling as $ts): ?>
              <li class="py-2 flex justify-between">
                <span class="font-medium"><?= e($ts['product_name']) ?></span>
                <span class="font-semibold text-blue-900"><?= (float)$ts['total_qty'] ?> sold (&#8377;<?= number_format((float)$ts['total_rev'], 2) ?>)</span>
              </li>
            <?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>
    </div>

    <!-- Public Catalogue Enquiries -->
    <div id="enquiries" class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <span class="font-bold">Catalogue Enquiries</span>
        <a href="?export_csv=1" class="bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">Export CSV</a>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500">
            <tr><th class="px-4 py-3">Customer</th><th class="px-4 py-3">Phone</th><th class="px-4 py-3">Message</th><th class="px-4 py-3">Status</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <?php foreach ($enquiries as $enq): ?>
              <tr>
                <td class="px-4 py-3 font-medium"><?= e($enq['customer_name']) ?></td>
                <td class="px-4 py-3"><?= e($enq['phone']) ?></td>
                <td class="px-4 py-3 max-w-xs truncate"><?= e($enq['message'] ?? '') ?></td>
                <td class="px-4 py-3">
                  <form method="POST" class="inline-flex gap-1">
                    <?= csrfField() ?>
                    <input type="hidden" name="enquiry_id" value="<?= (int)$enq['id'] ?>" />
                    <select name="status" class="rounded border border-slate-300 text-xs px-2 py-1">
                      <?php foreach (['New', 'Contacted', 'Quoted', 'Closed'] as $st): ?>
                        <option value="<?= $st ?>" <?= $enq['status'] === $st ? 'selected' : '' ?>><?= $st ?></option>
                      <?php endforeach; ?>
                    </select>
                    <button type="submit" name="update_enquiry_status" value="1" class="bg-blue-900 text-white text-xs px-2 py-1 rounded">Save</button>
                  </form>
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
