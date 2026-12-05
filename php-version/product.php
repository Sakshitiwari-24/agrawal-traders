<?php
require_once __DIR__ . '/config/config.php';

$slug = trim($_GET['slug'] ?? '');
$pdo = getDB();
$stmt = $pdo->prepare("
    SELECT p.*, b.name AS brand_name, c.name AS category_name, c.slug AS category_slug, u.short_label AS unit_label
    FROM products p
    LEFT JOIN brands b ON b.id = p.brand_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.unit_id
    WHERE p.slug = ? LIMIT 1
");
$stmt->execute([$slug]);
$product = $stmt->fetch();

if (!$product) {
    http_response_code(404);
    $pageTitle = 'Product Not Found';
    require_once __DIR__ . '/includes/header.php';
    echo '<div class="max-w-xl mx-auto px-4 py-16 text-center"><h1 class="font-heading text-2xl font-bold mb-3">Product Not Found</h1><a href="catalogue.php" class="text-primary-800 underline">Back to Catalogue</a></div>';
    require_once __DIR__ . '/includes/footer.php';
    exit;
}

// Handle Add to Cart POST
$addedMsg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['add_to_cart'])) {
    $qty = max(1, (int)($_POST['quantity'] ?? 1));
    if (!isset($_SESSION['cart'])) $_SESSION['cart'] = [];
    $key = (string)$product['id'];
    if (isset($_SESSION['cart'][$key])) {
        $_SESSION['cart'][$key]['quantity'] += $qty;
    } else {
        $_SESSION['cart'][$key] = [
            'product_id' => $product['id'],
            'name' => $product['name'],
            'slug' => $product['slug'],
            'unit_label' => $product['unit_label'] ?? 'pc',
            'price' => $product['selling_price'],
            'show_price' => isPriceVisible($product),
            'quantity' => $qty,
        ];
    }
    $addedMsg = 'Added ' . $qty . ' ' . ($product['unit_label'] ?? 'pc') . ' to Enquiry Cart!';
}

$pageTitle = $product['name'] . ' | ' . SHOP_NAME;
require_once __DIR__ . '/includes/header.php';

$specs = $product['specs_json'] ? json_decode($product['specs_json'], true) : [];
$waMsg = "Hello " . SHOP_NAME . "! I am interested in:\n*Product:* " . $product['name'] . "\n*SKU:* " . ($product['sku'] ?? '-') . "\n*Unit:* " . ($product['unit_label'] ?? 'pc') . "\nPlease share availability and best price.";
?>

<div class="max-w-6xl mx-auto px-4 py-8">
  <nav class="text-xs text-slate-500 mb-6">
    <a href="index.php" class="hover:text-primary-800">Home</a> /
    <a href="catalogue.php" class="hover:text-primary-800">Catalogue</a> /
    <span><?= e($product['name']) ?></span>
  </nav>

  <?php if ($addedMsg): ?>
    <div class="mb-6 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center justify-between">
      <span><?= e($addedMsg) ?></span>
      <a href="enquiry-cart.php" class="font-bold underline">View Cart &rarr;</a>
    </div>
  <?php endif; ?>

  <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
    <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden aspect-[4/3]">
      <img src="<?= e($product['image_url']) ?>" alt="<?= e($product['name']) ?>" class="w-full h-full object-cover" />
    </div>

    <div class="space-y-4">
      <div class="flex flex-wrap gap-2 items-center">
        <?php if (!empty($product['brand_name'])): ?>
          <span class="text-xs font-semibold bg-primary-50 text-primary-800 px-2.5 py-1 rounded"><?= e($product['brand_name']) ?></span>
        <?php endif; ?>
        <span class="text-xs font-semibold px-2.5 py-1 rounded <?= $product['in_stock'] ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700' ?>">
          <?= $product['in_stock'] ? 'In Stock' : 'Out of Stock' ?>
        </span>
        <?php if (!empty($product['sku'])): ?>
          <span class="text-xs text-slate-500">SKU: <?= e($product['sku']) ?></span>
        <?php endif; ?>
      </div>

      <h1 class="font-heading text-2xl sm:text-3xl font-bold text-slate-900"><?= e($product['name']) ?></h1>

      <?php if (isPriceVisible($product)): ?>
        <div class="flex items-baseline gap-3">
          <span class="text-3xl font-bold text-primary-900">&#8377;<?= number_format((float)$product['selling_price']) ?></span>
          <?php if (!empty($product['mrp']) && $product['mrp'] > $product['selling_price']): ?>
            <span class="text-base text-slate-400 line-through">&#8377;<?= number_format((float)$product['mrp']) ?></span>
            <span class="text-xs font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
              <?= round((($product['mrp'] - $product['selling_price']) / $product['mrp']) * 100) ?>% OFF
            </span>
          <?php endif; ?>
          <span class="text-sm text-slate-500">/ <?= e($product['unit_label'] ?? 'pc') ?></span>
        </div>
      <?php else: ?>
        <div class="bg-accent-50 border border-accent-200 text-accent-700 font-semibold px-4 py-2 rounded-lg inline-block">
          Ask Price on WhatsApp
        </div>
      <?php endif; ?>

      <p class="text-xs text-slate-500"><?= e(PRICE_DISCLAIMER) ?></p>
      <p class="text-slate-600"><?= e($product['description']) ?></p>

      <form method="POST" class="flex flex-wrap items-center gap-3 pt-2">
        <div class="flex items-center gap-2">
          <label class="text-sm font-semibold">Qty (<?= e($product['unit_label'] ?? 'pc') ?>):</label>
          <input type="number" name="quantity" value="1" min="1" max="9999" class="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <button type="submit" name="add_to_cart" value="1" class="bg-primary-800 hover:bg-primary-900 text-white font-semibold px-5 py-2.5 rounded-xl text-sm">
          Add to Enquiry Cart
        </button>
        <a href="<?= e(buildWhatsAppUrl($waMsg)) ?>" target="_blank" rel="noopener noreferrer"
           class="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-xl text-sm">
          Enquire on WhatsApp
        </a>
      </form>

      <?php if (is_array($specs) && count($specs) > 0): ?>
        <div class="pt-4">
          <h2 class="font-heading font-semibold text-lg mb-2">Specifications</h2>
          <table class="w-full text-sm bg-white border border-slate-200 rounded-xl overflow-hidden">
            <?php foreach ($specs as $k => $v): ?>
              <tr class="border-b border-slate-100 last:border-0">
                <td class="px-4 py-2 font-medium text-slate-600 bg-slate-50 w-2/5"><?= e((string)$k) ?></td>
                <td class="px-4 py-2 text-slate-900"><?= e((string)$v) ?></td>
              </tr>
            <?php endforeach; ?>
          </table>
        </div>
      <?php endif; ?>
    </div>
  </div>
</div>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
