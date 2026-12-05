<?php
$pageTitle = 'Product Catalogue | ' . 'Agrawal Traders';
require_once __DIR__ . '/includes/header.php';

$pdo = getDB();
$categories = $pdo->query("SELECT * FROM categories ORDER BY sort_order ASC")->fetchAll();
$brands = $pdo->query("SELECT * FROM brands ORDER BY name ASC")->fetchAll();

$catSlug = trim($_GET['category'] ?? '');
$brandSlug = trim($_GET['brand'] ?? '');
$q = trim($_GET['q'] ?? '');

$where = [];
$params = [];

if ($catSlug !== '') {
    $stmt = $pdo->prepare("SELECT id FROM categories WHERE slug = ? LIMIT 1");
    $stmt->execute([$catSlug]);
    $catRow = $stmt->fetch();
    if ($catRow) {
        $childStmt = $pdo->prepare("SELECT id FROM categories WHERE parent_id = ?");
        $childStmt->execute([$catRow['id']]);
        $catIds = array_merge([$catRow['id']], $childStmt->fetchAll(PDO::FETCH_COLUMN));
        $placeholders = implode(',', array_fill(0, count($catIds), '?'));
        $where[] = "p.category_id IN ($placeholders)";
        $params = array_merge($params, $catIds);
    }
}

if ($brandSlug !== '') {
    $where[] = "b.slug = ?";
    $params[] = $brandSlug;
}

if ($q !== '') {
    $where[] = "(p.name LIKE ? OR p.sku LIKE ? OR b.name LIKE ?)";
    $like = '%' . $q . '%';
    array_push($params, $like, $like, $like);
}

$sql = "
    SELECT p.*, b.name AS brand_name, c.name AS category_name, u.short_label AS unit_label
    FROM products p
    LEFT JOIN brands b ON b.id = p.brand_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.unit_id
";
if ($where) {
    $sql .= " WHERE " . implode(' AND ', $where);
}
$sql .= " ORDER BY p.is_featured DESC, p.id DESC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll();
?>

<div class="max-w-7xl mx-auto px-4 py-8">
  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
    <div>
      <h1 class="font-heading text-2xl sm:text-3xl font-bold text-slate-900">Product Catalogue</h1>
      <p class="text-sm text-slate-600">Showing <?= count($products) ?> product(s)</p>
    </div>
    <form method="GET" class="flex flex-wrap gap-2">
      <select name="category" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
        <option value="">All Categories</option>
        <?php foreach ($categories as $c): ?>
          <option value="<?= e($c['slug']) ?>" <?= $catSlug === $c['slug'] ? 'selected' : '' ?>>
            <?= $c['parent_id'] ? '— ' : '' ?><?= e($c['name']) ?>
          </option>
        <?php endforeach; ?>
      </select>
      <select name="brand" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
        <option value="">All Brands</option>
        <?php foreach ($brands as $b): ?>
          <option value="<?= e($b['slug']) ?>" <?= $brandSlug === $b['slug'] ? 'selected' : '' ?>><?= e($b['name']) ?></option>
        <?php endforeach; ?>
      </select>
      <input type="search" name="q" value="<?= e($q) ?>" placeholder="Search..." class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <button type="submit" class="bg-primary-800 text-white px-4 py-2 rounded-lg text-sm font-semibold">Filter</button>
      <a href="catalogue.php" class="border border-slate-300 bg-white px-3 py-2 rounded-lg text-sm">Reset</a>
    </form>
  </div>

  <?php if (empty($products)): ?>
    <div class="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-600">
      No products matched your filter. <a href="catalogue.php" class="text-primary-800 font-semibold underline">View all products</a>
    </div>
  <?php else: ?>
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
      <?php foreach ($products as $prod): ?>
        <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col">
          <a href="product.php?slug=<?= e($prod['slug']) ?>" class="aspect-[4/3] bg-slate-100 block relative">
            <img src="<?= e($prod['image_url']) ?>" alt="<?= e($prod['name']) ?>" class="w-full h-full object-cover" loading="lazy" />
            <span class="absolute top-2 left-2 text-[11px] font-semibold px-2 py-0.5 rounded-full <?= $prod['in_stock'] ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700' ?>">
              <?= $prod['in_stock'] ? 'In Stock' : 'Out of Stock' ?>
            </span>
          </a>
          <div class="p-4 flex-1 flex flex-col">
            <span class="text-xs text-slate-500"><?= e($prod['brand_name'] ?? '') ?> &bull; <?= e($prod['category_name'] ?? '') ?></span>
            <a href="product.php?slug=<?= e($prod['slug']) ?>" class="font-heading font-semibold text-slate-900 hover:text-primary-800 text-sm sm:text-base mt-1 mb-2 line-clamp-2">
              <?= e($prod['name']) ?>
            </a>
            <div class="mt-auto pt-2">
              <?php if (isPriceVisible($prod)): ?>
                <div class="flex items-baseline gap-2 mb-2">
                  <span class="text-lg font-bold text-primary-900">&#8377;<?= number_format((float)$prod['selling_price']) ?></span>
                  <span class="text-xs text-slate-500">/ <?= e($prod['unit_label'] ?? 'pc') ?></span>
                </div>
              <?php else: ?>
                <span class="inline-block text-xs font-semibold text-accent-600 bg-accent-50 px-2.5 py-1 rounded mb-2">Ask Price</span>
              <?php endif; ?>
              <a href="product.php?slug=<?= e($prod['slug']) ?>" class="block text-center bg-primary-800 hover:bg-primary-900 text-white text-xs font-semibold py-2 rounded-lg">
                View Details
              </a>
            </div>
          </div>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
