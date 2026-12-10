<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$flash = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();

    // Add or Update Item
    if (isset($_POST['save_item'])) {
        $id = (int)($_POST['id'] ?? 0);
        $name = trim($_POST['name'] ?? '');
        $sku = trim($_POST['sku'] ?? '') ?: null;
        $barcode = trim($_POST['barcode'] ?? '') ?: null;
        $catId = (int)($_POST['category_id'] ?? 0);
        $brandId = !empty($_POST['brand_id']) ? (int)$_POST['brand_id'] : null;
        $unitId = !empty($_POST['unit_id']) ? (int)$_POST['unit_id'] : 1;
        $supplierId = !empty($_POST['default_supplier_id']) ? (int)$_POST['default_supplier_id'] : null;
        $purchasePrice = (float)($_POST['purchase_price'] ?? 0);
        $sellingPrice = (float)($_POST['selling_price'] ?? 0);
        $retailPrice = ($_POST['retail_price'] ?? '') !== '' ? (float)$_POST['retail_price'] : $sellingPrice;
        $wholesalePrice = ($_POST['wholesale_price'] ?? '') !== '' ? (float)$_POST['wholesale_price'] : round($sellingPrice * 0.92, 2);
        $contractorPrice = ($_POST['contractor_price'] ?? '') !== '' ? (float)$_POST['contractor_price'] : round($sellingPrice * 0.95, 2);
        $hsnCode = trim($_POST['hsn_code'] ?? '') ?: '3917';
        $gstPercent = (float)($_POST['gst_percent'] ?? 18);
        $stockQty = (float)($_POST['stock_qty'] ?? 0);
        $minStock = (float)($_POST['min_stock_level'] ?? 5);

        if ($name === '' || $catId <= 0) {
            $error = 'Product name and category are required.';
        } else {
            if ($id > 0) {
                $oldStmt = $pdo->prepare("SELECT purchase_price, selling_price, retail_price, wholesale_price, contractor_price FROM products WHERE id = ?");
                $oldStmt->execute([$id]);
                $oldRow = $oldStmt->fetch() ?: null;

                $stmt = $pdo->prepare("UPDATE products SET name=?, sku=?, barcode=?, hsn_code=?, category_id=?, brand_id=?, unit_id=?, default_supplier_id=?, purchase_price=?, selling_price=?, retail_price=?, wholesale_price=?, contractor_price=?, gst_percent=?, min_stock_level=?, in_stock = (stock_qty > 0) WHERE id=?");
                $stmt->execute([$name, $sku, $barcode, $hsnCode, $catId, $brandId, $unitId, $supplierId, $purchasePrice, $sellingPrice, $retailPrice, $wholesalePrice, $contractorPrice, $gstPercent, $minStock, $id]);
                logAudit($pdo, 'update_item', 'products', $id, $oldRow, ['selling_price' => $sellingPrice, 'purchase_price' => $purchasePrice]);
                $flash = 'Item updated and logged.';
            } else {
                $slug = strtolower(trim(preg_replace('/[^A-Za-z0-9-]+/', '-', $name), '-')) . '-' . rand(100, 999);
                $pdo->beginTransaction();
                try {
                    $stmt = $pdo->prepare("INSERT INTO products (name, slug, sku, barcode, hsn_code, category_id, brand_id, unit_id, default_supplier_id, purchase_price, selling_price, retail_price, wholesale_price, contractor_price, gst_percent, stock_qty, min_stock_level, in_stock, price_mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'show')");
                    $stmt->execute([$name, $slug, $sku, $barcode, $hsnCode, $catId, $brandId, $unitId, $supplierId, $purchasePrice, $sellingPrice, $retailPrice, $wholesalePrice, $contractorPrice, $gstPercent, $stockQty, $minStock, $stockQty > 0 ? 1 : 0]);
                    $newId = (int)$pdo->lastInsertId();
                    if ($stockQty != 0.0) {
                        $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reason, created_by) VALUES (?, 'in', ?, ?, 'opening', 'Opening stock', ?)")
                            ->execute([$newId, $stockQty, $stockQty, $auth['id']]);
                    }
                    logAudit($pdo, 'create_item', 'products', $newId, null, ['name' => $name, 'selling_price' => $sellingPrice]);
                    $pdo->commit();
                    $flash = 'New item added to inventory.';
                } catch (Throwable $ex) {
                    $pdo->rollBack();
                    $error = 'Error saving item: ' . $ex->getMessage();
                }
            }
        }
    }

    // Stock Adjustment / Stock In / Stock Out
    if (isset($_POST['adjust_stock'])) {
        $prodId = (int)($_POST['product_id'] ?? 0);
        $type = $_POST['adj_type'] ?? 'adjustment';
        $qty = (float)($_POST['adj_qty'] ?? 0);
        $reason = trim($_POST['reason'] ?? '');

        if ($prodId > 0 && $qty != 0.0 && $reason !== '') {
            $pdo->beginTransaction();
            try {
                $cur = $pdo->prepare("SELECT stock_qty FROM products WHERE id = ? FOR UPDATE");
                $cur->execute([$prodId]);
                $oldQty = (float)$cur->fetchColumn();
                $delta = $type === 'out' ? -abs($qty) : ($type === 'in' ? abs($qty) : $qty);
                $newQty = max(0, $oldQty + $delta);

                $pdo->prepare("UPDATE products SET stock_qty = ?, in_stock = ? WHERE id = ?")
                    ->execute([$newQty, $newQty > 0 ? 1 : 0, $prodId]);
                $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reason, created_by) VALUES (?, ?, ?, ?, 'manual', ?, ?)")
                    ->execute([$prodId, $type, $delta, $newQty, $reason, $auth['id']]);
                $pdo->commit();
                $flash = 'Stock updated and logged to movement ledger.';
            } catch (Throwable $ex) {
                $pdo->rollBack();
                $error = 'Stock update failed: ' . $ex->getMessage();
            }
        } else {
            $error = 'Please enter a valid quantity and reason for stock change.';
        }
    }

    // Soft Delete Item (moves to Recycle Bin)
    if (isset($_POST['delete_item'])) {
        $delId = (int)$_POST['delete_id'];
        $pdo->prepare("UPDATE products SET deleted_at = NOW() WHERE id = ?")->execute([$delId]);
        logAudit($pdo, 'soft_delete', 'products', $delId, null, ['deleted_at' => date('Y-m-d H:i:s')]);
        $flash = 'Item moved to Recycle Bin.';
    }
}

$filter = $_GET['filter'] ?? 'all';
$q = trim($_GET['q'] ?? '');
$editItem = null;
if (!empty($_GET['edit'])) {
    $st = $pdo->prepare("SELECT * FROM products WHERE id = ?");
    $st->execute([(int)$_GET['edit']]);
    $editItem = $st->fetch();
}

$where = ["p.deleted_at IS NULL"];
$params = [];
if ($filter === 'low') {
    $where[] = "p.stock_qty > 0 AND p.stock_qty <= p.min_stock_level";
} elseif ($filter === 'out') {
    $where[] = "p.stock_qty <= 0";
}
if ($q !== '') {
    $where[] = "(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)";
    $like = "%$q%";
    array_push($params, $like, $like, $like);
}

$sql = "SELECT p.*, c.name AS category_name, b.name AS brand_name, u.short_label AS unit_label
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN brands b ON b.id = p.brand_id
        LEFT JOIN units u ON u.id = p.unit_id";
if ($where) $sql .= " WHERE " . implode(" AND ", $where);
$sql .= " ORDER BY p.stock_qty ASC, p.id DESC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$items = $stmt->fetchAll();

$categories = $pdo->query("SELECT id, name FROM categories ORDER BY name ASC")->fetchAll();
$brands = $pdo->query("SELECT id, name FROM brands ORDER BY name ASC")->fetchAll();
$units = $pdo->query("SELECT id, name FROM units ORDER BY id ASC")->fetchAll();
$suppliers = $pdo->query("SELECT id, name FROM suppliers ORDER BY name ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Items &amp; Stock | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>

  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold text-slate-900"><?= at_label('Items & Inventory Management', 'सामान और स्टॉक प्रबंधन') ?></h1>
      <a href="stock_ledger.php" class="bg-slate-800 hover:bg-slate-900 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl">
        View Stock Movement Ledger &rarr;
      </a>
    </div>

    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium"><?= e($flash) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium"><?= e($error) ?></div><?php endif; ?>

    <!-- Add / Edit Item Form -->
    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
      <?= csrfField() ?>
      <input type="hidden" name="id" value="<?= (int)($editItem['id'] ?? 0) ?>" />
      <h2 class="font-bold text-base text-blue-950"><?= $editItem ? 'Edit Item' : 'Add New Item' ?></h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input type="text" name="name" required value="<?= e($editItem['name'] ?? '') ?>" placeholder="Item Name *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm lg:col-span-2" />
        <input type="text" name="sku" value="<?= e($editItem['sku'] ?? '') ?>" placeholder="SKU" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="text" name="barcode" value="<?= e($editItem['barcode'] ?? '') ?>" placeholder="Barcode" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="text" name="hsn_code" value="<?= e($editItem['hsn_code'] ?? '3917') ?>" placeholder="HSN Code" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />

        <select name="category_id" required class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Category *</option>
          <?php foreach ($categories as $c): ?>
            <option value="<?= $c['id'] ?>" <?= ((int)($editItem['category_id'] ?? 0) === (int)$c['id']) ? 'selected' : '' ?>><?= e($c['name']) ?></option>
          <?php endforeach; ?>
        </select>

        <select name="brand_id" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Brand (Optional)</option>
          <?php foreach ($brands as $b): ?>
            <option value="<?= $b['id'] ?>" <?= ((int)($editItem['brand_id'] ?? 0) === (int)$b['id']) ? 'selected' : '' ?>><?= e($b['name']) ?></option>
          <?php endforeach; ?>
        </select>

        <select name="unit_id" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <?php foreach ($units as $u): ?>
            <option value="<?= $u['id'] ?>" <?= ((int)($editItem['unit_id'] ?? 1) === (int)$u['id']) ? 'selected' : '' ?>><?= e($u['name']) ?></option>
          <?php endforeach; ?>
        </select>

        <select name="default_supplier_id" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="">Default Supplier</option>
          <?php foreach ($suppliers as $s): ?>
            <option value="<?= $s['id'] ?>" <?= ((int)($editItem['default_supplier_id'] ?? 0) === (int)$s['id']) ? 'selected' : '' ?>><?= e($s['name']) ?></option>
          <?php endforeach; ?>
        </select>

        <input type="number" step="0.01" name="purchase_price" value="<?= e((string)($editItem['purchase_price'] ?? '')) ?>" placeholder="Purchase Price (₹)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" name="selling_price" value="<?= e((string)($editItem['selling_price'] ?? '')) ?>" placeholder="Selling Price (₹)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" name="gst_percent" value="<?= e((string)($editItem['gst_percent'] ?? '18')) ?>" placeholder="GST %" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="number" step="0.01" name="min_stock_level" value="<?= e((string)($editItem['min_stock_level'] ?? '5')) ?>" placeholder="Min Stock Alert" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <?php if (!$editItem): ?>
          <input type="number" step="0.01" name="stock_qty" value="0" placeholder="Opening Stock Qty" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <?php endif; ?>
      </div>
      <div class="flex gap-2">
        <button type="submit" name="save_item" value="1" class="bg-blue-900 hover:bg-blue-950 text-white font-semibold px-5 py-2 rounded-xl text-sm">
          <?= $editItem ? 'Update Item' : 'Save New Item' ?>
        </button>
        <?php if ($editItem): ?>
          <a href="items.php" class="border border-slate-300 px-4 py-2 rounded-xl text-sm">Cancel</a>
        <?php endif; ?>
      </div>
    </form>

    <!-- Filter Bar -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex gap-2 text-xs sm:text-sm font-semibold">
        <a href="items.php" class="px-3.5 py-2 rounded-xl border <?= $filter === 'all' ? 'bg-blue-900 text-white border-blue-900' : 'bg-white border-slate-200' ?>">All Items</a>
        <a href="items.php?filter=low" class="px-3.5 py-2 rounded-xl border <?= $filter === 'low' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white border-slate-200 text-amber-700' ?>">Low Stock</a>
        <a href="items.php?filter=out" class="px-3.5 py-2 rounded-xl border <?= $filter === 'out' ? 'bg-red-600 text-white border-red-600' : 'bg-white border-slate-200 text-red-700' ?>">Out of Stock</a>
      </div>
      <form method="GET" class="flex gap-2">
        <input type="hidden" name="filter" value="<?= e($filter) ?>" />
        <input type="search" name="q" value="<?= e($q) ?>" placeholder="Search name, SKU, barcode..." class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-60" />
        <button type="submit" class="bg-slate-800 text-white px-4 py-1.5 rounded-lg text-sm font-semibold">Search</button>
      </form>
    </div>

    <!-- Items Table with Inline Stock Adjustment -->
    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th class="p-3">Item / SKU / Barcode</th>
              <th class="p-3">Category / Brand</th>
              <th class="p-3">Buy / Sell (GST)</th>
              <th class="p-3">Stock</th>
              <th class="p-3">Quick Stock Adjust</th>
              <th class="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <?php foreach ($items as $it): ?>
              <?php
                $qty = (float)$it['stock_qty'];
                $min = (float)$it['min_stock_level'];
                $badge = $qty <= 0 ? 'bg-red-100 text-red-700' : ($qty <= $min ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800');
              ?>
              <tr>
                <td class="p-3">
                  <div class="font-semibold text-slate-900"><?= e($it['name']) ?></div>
                  <div class="text-xs text-slate-500">SKU: <?= e($it['sku'] ?? '-') ?> | Bar: <?= e($it['barcode'] ?? '-') ?></div>
                </td>
                <td class="p-3 text-xs">
                  <div><?= e($it['category_name'] ?? '-') ?></div>
                  <div class="text-slate-500"><?= e($it['brand_name'] ?? '-') ?></div>
                </td>
                <td class="p-3 text-xs">
                  <div>Buy: &#8377;<?= number_format((float)$it['purchase_price'], 2) ?></div>
                  <div class="font-semibold text-blue-900">Sell: &#8377;<?= number_format((float)$it['selling_price'], 2) ?> (<?= (float)$it['gst_percent'] ?>%)</div>
                </td>
                <td class="p-3">
                  <span class="px-2.5 py-1 rounded-full text-xs font-bold <?= $badge ?>">
                    <?= $qty ?> <?= e($it['unit_label'] ?? 'pc') ?>
                  </span>
                  <div class="text-[11px] text-slate-400 mt-0.5">Min: <?= $min ?></div>
                </td>
                <td class="p-3">
                  <form method="POST" class="flex flex-wrap items-center gap-1">
                    <?= csrfField() ?>
                    <input type="hidden" name="product_id" value="<?= (int)$it['id'] ?>" />
                    <select name="adj_type" class="rounded border border-slate-300 text-xs px-1.5 py-1 bg-white">
                      <option value="in">+ In</option>
                      <option value="out">- Out</option>
                      <option value="adjustment">+/- Adj</option>
                    </select>
                    <input type="number" step="0.01" name="adj_qty" required placeholder="Qty" class="w-16 rounded border border-slate-300 text-xs px-1.5 py-1" />
                    <input type="text" name="reason" required placeholder="Reason" class="w-24 rounded border border-slate-300 text-xs px-1.5 py-1" />
                    <button type="submit" name="adjust_stock" value="1" class="bg-blue-900 text-white text-xs px-2 py-1 rounded font-semibold">Go</button>
                  </form>
                </td>
                <td class="p-3 text-right whitespace-nowrap space-x-2">
                  <a href="items.php?edit=<?= (int)$it['id'] ?>" class="text-xs font-semibold text-blue-800 hover:underline">Edit</a>
                  <form method="POST" class="inline" onsubmit="return confirm('Delete this item?');">
                    <?= csrfField() ?>
                    <input type="hidden" name="delete_id" value="<?= (int)$it['id'] ?>" />
                    <button type="submit" name="delete_item" value="1" class="text-xs font-semibold text-red-600 hover:underline">Delete</button>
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
