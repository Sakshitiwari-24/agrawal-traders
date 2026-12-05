<?php
$pageTitle = 'Agrawal Traders | Hardware, Pipes, Tiles & Sanitaryware';
require_once __DIR__ . '/includes/header.php';

$pdo = getDB();
$mainCats = $pdo->query("SELECT * FROM categories WHERE parent_id IS NULL ORDER BY sort_order ASC")->fetchAll();
$brands = $pdo->query("SELECT * FROM brands WHERE is_featured = 1 ORDER BY name ASC LIMIT 12")->fetchAll();
$featured = $pdo->query("
    SELECT p.*, b.name AS brand_name, c.name AS category_name, u.short_label AS unit_label
    FROM products p
    LEFT JOIN brands b ON b.id = p.brand_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.unit_id
    WHERE p.is_featured = 1
    ORDER BY p.id DESC LIMIT 8
")->fetchAll();
?>

<!-- Hero -->
<section class="bg-gradient-to-br from-primary-900 via-primary-800 to-slate-900 text-white py-12 sm:py-16">
  <div class="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
    <div class="space-y-5">
      <span class="inline-block bg-white/10 border border-white/20 text-accent-400 text-xs font-semibold px-3 py-1 rounded-full">
        <?= e(SHOP_NAME) ?> &bull; <?= e(SHOP_TIMINGS) ?>
      </span>
      <h1 class="font-heading text-3xl sm:text-5xl font-bold leading-tight">
        Complete Hardware, Pipes, Tiles &amp; Sanitaryware
      </h1>
      <p class="text-slate-200 text-base sm:text-lg">
        Wholesale &amp; retail prices for homeowners, plumbers, contractors, and builders.
      </p>
      <div class="flex flex-wrap gap-3 pt-1">
        <a href="catalogue.php" class="bg-accent-500 hover:bg-accent-600 text-white font-semibold px-6 py-3 rounded-xl shadow">
          Browse Catalogue &rarr;
        </a>
        <a href="tile-calculator.php" class="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold px-5 py-3 rounded-xl">
          Tile Calculator
        </a>
      </div>
    </div>
    <div class="aspect-[16/10] rounded-2xl overflow-hidden shadow-2xl border border-white/15">
      <img src="images/hero-hardware.jpg" alt="Agrawal Traders Showroom" class="w-full h-full object-cover" />
    </div>
  </div>
</section>

<!-- 6 Main Departments -->
<section class="max-w-7xl mx-auto px-4 py-12">
  <h2 class="font-heading text-2xl sm:text-3xl font-bold text-slate-900 mb-6">Shop by Department</h2>
  <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
    <?php foreach ($mainCats as $cat): ?>
      <a href="catalogue.php?category=<?= e($cat['slug']) ?>" class="bg-white border border-slate-200 hover:border-primary-700 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all">
        <div class="aspect-[4/3] bg-slate-100">
          <img src="<?= e($cat['image_url']) ?>" alt="<?= e($cat['name']) ?>" class="w-full h-full object-cover" loading="lazy" />
        </div>
        <div class="p-3 text-center">
          <span class="font-heading font-semibold text-sm text-slate-900"><?= e($cat['name']) ?></span>
        </div>
      </a>
    <?php endforeach; ?>
  </div>
</section>

<!-- Featured Products -->
<section class="max-w-7xl mx-auto px-4 pb-12">
  <div class="flex items-center justify-between mb-6">
    <h2 class="font-heading text-2xl sm:text-3xl font-bold text-slate-900">Featured Products</h2>
    <a href="catalogue.php" class="text-sm font-semibold text-primary-800 hover:underline">View All &rarr;</a>
  </div>
  <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
    <?php foreach ($featured as $prod): ?>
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
                <?php if (!empty($prod['mrp']) && $prod['mrp'] > $prod['selling_price']): ?>
                  <span class="text-xs text-slate-400 line-through">&#8377;<?= number_format((float)$prod['mrp']) ?></span>
                <?php endif; ?>
                <span class="text-xs text-slate-500">/ <?= e($prod['unit_label'] ?? 'pc') ?></span>
              </div>
            <?php else: ?>
              <span class="inline-block text-xs font-semibold text-accent-600 bg-accent-50 px-2.5 py-1 rounded mb-2">Ask Price</span>
            <?php endif; ?>
            <a href="product.php?slug=<?= e($prod['slug']) ?>" class="block text-center bg-primary-800 hover:bg-primary-900 text-white text-xs font-semibold py-2 rounded-lg">
              View &amp; Enquire
            </a>
          </div>
        </div>
      </div>
    <?php endforeach; ?>
  </div>
</section>

<!-- Brand Strip -->
<section class="bg-white border-y border-slate-200 py-10">
  <div class="max-w-7xl mx-auto px-4">
    <h2 class="font-heading text-xl sm:text-2xl font-bold text-slate-900 mb-5">Authorized &amp; Trusted Brands</h2>
    <div class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
      <?php foreach ($brands as $b): ?>
        <a href="catalogue.php?brand=<?= e($b['slug']) ?>" class="border border-slate-200 hover:border-primary-700 rounded-xl py-3 px-3 text-center font-heading font-semibold text-sm text-slate-800 bg-slate-50">
          <?= e($b['name']) ?>
        </a>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
