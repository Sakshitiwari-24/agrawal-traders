<?php
require_once __DIR__ . '/../config/config.php';
$cartCount = 0;
if (!empty($_SESSION['cart']) && is_array($_SESSION['cart'])) {
    foreach ($_SESSION['cart'] as $item) {
        $cartCount += (int)($item['quantity'] ?? 1);
    }
}
$pageTitle = $pageTitle ?? SHOP_NAME . ' | Hardware & Sanitaryware Store';
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= e($pageTitle) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap" rel="stylesheet" />
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            primary: { 50: '#eff6ff', 100: '#dbeafe', 700: '#1e40af', 800: '#0f3d73', 900: '#0b2b52' },
            accent: { 400: '#fb923c', 500: '#f97316', 600: '#ea580c' }
          },
          fontFamily: { sans: ['Inter', 'sans-serif'], heading: ['Poppins', 'sans-serif'] }
        }
      }
    }
  </script>
</head>
<body class="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
  <!-- Top Bar -->
  <div class="bg-primary-900 text-slate-200 text-xs py-1.5 px-4">
    <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
      <span><?= e(SHOP_TIMINGS) ?> &bull; GSTIN: <?= e(SHOP_GST) ?></span>
      <a href="tel:<?= e(SHOP_PHONE) ?>" class="font-semibold hover:text-accent-400">
        Call: <?= e(SHOP_PHONE) ?>
      </a>
    </div>
  </div>

  <!-- Navbar -->
  <header class="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
    <div class="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <a href="index.php" class="flex items-center gap-2.5">
        <span class="w-9 h-9 rounded-lg bg-primary-800 text-accent-400 font-heading font-bold flex items-center justify-center">AT</span>
        <div>
          <span class="block font-heading font-bold text-primary-900 text-base sm:text-lg leading-tight"><?= e(SHOP_NAME) ?></span>
          <span class="block text-[11px] text-slate-500">Hardware &amp; Sanitaryware</span>
        </div>
      </a>

      <form action="catalogue.php" method="GET" class="flex-1 max-w-md hidden md:flex">
        <input type="search" name="q" value="<?= e($_GET['q'] ?? '') ?>" placeholder="Search pipes, tiles, taps, SKU..."
          class="w-full px-3.5 py-2 text-sm bg-slate-100 border border-slate-200 rounded-l-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-700" />
        <button type="submit" class="bg-primary-800 text-white px-4 py-2 text-sm font-semibold rounded-r-lg">Search</button>
      </form>

      <nav class="flex items-center gap-4 text-sm font-medium text-slate-700">
        <a href="index.php" class="hover:text-primary-800">Home</a>
        <a href="catalogue.php" class="hover:text-primary-800">Catalogue</a>
        <a href="tile-calculator.php" class="hover:text-primary-800 hidden sm:inline">Tile Calculator</a>
        <a href="contact.php" class="hover:text-primary-800">Contact</a>
        <a href="enquiry-cart.php" class="bg-accent-500 hover:bg-accent-600 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold">
          Cart (<?= $cartCount ?>)
        </a>
      </nav>
    </div>
  </header>
  <main class="flex-1">
