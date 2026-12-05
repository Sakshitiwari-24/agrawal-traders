<?php
require_once __DIR__ . '/../config/config.php';

if (empty($_SESSION['admin_id'])) {
    header('Location: login.php');
    exit;
}

$pdo = getDB();

// Quick Stock Toggle
if (isset($_GET['toggle_stock'])) {
    $id = (int)$_GET['toggle_stock'];
    $pdo->prepare("UPDATE products SET in_stock = NOT in_stock WHERE id = ?")->execute([$id]);
    header('Location: index.php');
    exit;
}

// Update Enquiry Status
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['update_enquiry_status'])) {
    $eid = (int)$_POST['enquiry_id'];
    $status = $_POST['status'] ?? 'New';
    if (in_array($status, ['New', 'Contacted', 'Quoted', 'Closed'], true)) {
        $pdo->prepare("UPDATE enquiries SET status = ? WHERE id = ?")->execute([$status, $eid]);
    }
    header('Location: index.php#enquiries');
    exit;
}

// Add Product
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['add_product'])) {
    $name = trim($_POST['name'] ?? '');
    $sku = trim($_POST['sku'] ?? '');
    $catId = (int)$_POST['category_id'];
    $brandId = !empty($_POST['brand_id']) ? (int)$_POST['brand_id'] : null;
    $unitId = !empty($_POST['unit_id']) ? (int)$_POST['unit_id'] : 1;
    $mrp = $_POST['mrp'] !== '' ? (float)$_POST['mrp'] : null;
    $price = $_POST['selling_price'] !== '' ? (float)$_POST['selling_price'] : null;
    $slug = strtolower(trim(preg_replace('/[^A-Za-z0-9-]+/', '-', $name), '-')) . '-' . rand(100, 999);

    if ($name !== '' && $catId > 0) {
        $stmt = $pdo->prepare("INSERT INTO products (name, slug, sku, category_id, brand_id, unit_id, mrp, selling_price, price_mode, in_stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'show', 1)");
        $stmt->execute([$name, $slug, $sku ?: null, $catId, $brandId, $unitId, $mrp, $price]);
    }
    header('Location: index.php');
    exit;
}

// Export Enquiries CSV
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

$totalProducts = (int)$pdo->query("SELECT COUNT(*) FROM products")->fetchColumn();
$outOfStock = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE in_stock = 0")->fetchColumn();
$totalEnquiries = (int)$pdo->query("SELECT COUNT(*) FROM enquiries")->fetchColumn();

$products = $pdo->query("SELECT p.*, c.name AS category_name, b.name AS brand_name FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id ORDER BY p.id DESC LIMIT 30")->fetchAll();
$enquiries = $pdo->query("SELECT * FROM enquiries ORDER BY id DESC LIMIT 30")->fetchAll();
$categories = $pdo->query("SELECT id, name FROM categories ORDER BY name ASC")->fetchAll();
$brands = $pdo->query("SELECT id, name FROM brands ORDER BY name ASC")->fetchAll();
$units = $pdo->query("SELECT id, name FROM units ORDER BY id ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Dashboard | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <header class="bg-blue-950 text-white px-6 py-4 flex items-center justify-between">
    <h1 class="font-bold text-lg"><?= e(SHOP_NAME) ?> — Admin Panel</h1>
    <div class="flex items-center gap-4 text-sm">
      <a href="../index.php" class="hover:underline">View Store</a>
      <a href="logout.php" class="bg-orange-500 px-3 py-1 rounded font-semibold">Logout</a>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-4 py-8 space-y-8">
    <!-- Stats -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Total Products</p>
        <p class="text-3xl font-bold text-blue-900"><?= $totalProducts ?></p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Out of Stock</p>
        <p class="text-3xl font-bold text-red-600"><?= $outOfStock ?></p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Total Enquiries</p>
        <p class="text-3xl font-bold text-emerald-700"><?= $totalEnquiries ?></p>
      </div>
    </div>

    <!-- Quick Add Product -->
    <div class="bg-white border border-slate-200 rounded-xl p-6">
      <h2 class="font-bold text-lg mb-4">Add New Product</h2>
      <form method="POST" class="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <input type="text" name="name" required placeholder="Product Name *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm lg:col-span-2" />
        <input type="text" name="sku" placeholder="SKU" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select name="category_id" required class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Category *</option>
          <?php foreach ($categories as $c): ?><option value="<?= $c['id'] ?>"><?= e($c['name']) ?></option><?php endforeach; ?>
        </select>
        <select name="brand_id" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Brand</option>
          <?php foreach ($brands as $b): ?><option value="<?= $b['id'] ?>"><?= e($b['name']) ?></option><?php endforeach; ?>
        </select>
        <select name="unit_id" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <?php foreach ($units as $u): ?><option value="<?= $u['id'] ?>"><?= e($u['name']) ?></option><?php endforeach; ?>
        </select>
        <input type="number" step="0.01" name="mrp" placeholder="MRP (₹)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" name="selling_price" placeholder="Selling Price (₹)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" name="add_product" value="1" class="bg-blue-900 text-white font-semibold px-4 py-2 rounded-lg text-sm">Add Product</button>
      </form>
    </div>

    <!-- Products List -->
    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 font-bold">Products (Quick Stock Toggle)</div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500">
            <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Brand</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Price</th><th class="px-4 py-3">Stock</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <?php foreach ($products as $p): ?>
              <tr>
                <td class="px-4 py-3 font-medium"><?= e($p['name']) ?></td>
                <td class="px-4 py-3"><?= e($p['brand_name'] ?? '-') ?></td>
                <td class="px-4 py-3"><?= e($p['category_name'] ?? '-') ?></td>
                <td class="px-4 py-3">&#8377;<?= $p['selling_price'] !== null ? number_format((float)$p['selling_price']) : 'Ask' ?></td>
                <td class="px-4 py-3">
                  <a href="?toggle_stock=<?= $p['id'] ?>" class="px-2.5 py-1 rounded-full text-xs font-semibold <?= $p['in_stock'] ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700' ?>">
                    <?= $p['in_stock'] ? 'In Stock' : 'Out of Stock' ?>
                  </a>
                </td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Enquiries -->
    <div id="enquiries" class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <span class="font-bold">Customer Enquiries</span>
        <a href="?export_csv=1" class="bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">Export CSV</a>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500">
            <tr><th class="px-4 py-3">Customer</th><th class="px-4 py-3">Phone</th><th class="px-4 py-3">Type</th><th class="px-4 py-3">Message</th><th class="px-4 py-3">Status</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <?php foreach ($enquiries as $enq): ?>
              <tr>
                <td class="px-4 py-3 font-medium"><?= e($enq['customer_name']) ?></td>
                <td class="px-4 py-3"><?= e($enq['phone']) ?></td>
                <td class="px-4 py-3"><?= e($enq['customer_type']) ?></td>
                <td class="px-4 py-3 max-w-xs truncate"><?= e($enq['message'] ?? '') ?></td>
                <td class="px-4 py-3">
                  <form method="POST" class="inline-flex gap-1">
                    <input type="hidden" name="enquiry_id" value="<?= $enq['id'] ?>" />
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
