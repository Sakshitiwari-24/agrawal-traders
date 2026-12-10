<?php
// Shared Admin/POS Navigation + EN/HI Toggle
if (isset($_GET['lang']) && in_array($_GET['lang'], ['en', 'hi'], true)) {
    $_SESSION['admin_lang'] = $_GET['lang'];
}
$lang = $_SESSION['admin_lang'] ?? 'en';

function at_label(string $en, string $hi): string
{
    global $lang;
    return $lang === 'hi' ? $hi : $en;
}

$currentScript = basename($_SERVER['PHP_SELF'] ?? '');
$navItems = [
    ['href' => 'index.php', 'label' => at_label('Dashboard', 'डैशबोर्ड'), 'ownerOnly' => true],
    ['href' => 'pos.php', 'label' => at_label('POS Billing', 'बिलिंग / POS'), 'ownerOnly' => false],
    ['href' => 'quotations.php', 'label' => at_label('Quotations', 'कोटेशन'), 'ownerOnly' => false],
    ['href' => 'invoices.php', 'label' => at_label('Invoices & Voids', 'बिल और वापसी'), 'ownerOnly' => false],
    ['href' => 'items.php', 'label' => at_label('Items & Stock', 'सामान और स्टॉक'), 'ownerOnly' => true],
    ['href' => 'barcodes.php', 'label' => at_label('Barcodes', 'बारकोड'), 'ownerOnly' => true],
    ['href' => 'customers.php', 'label' => at_label('Customers (Udhaar)', 'ग्राहक (उधार)'), 'ownerOnly' => false],
    ['href' => 'suppliers.php', 'label' => at_label('Suppliers', 'सप्लायर'), 'ownerOnly' => true],
    ['href' => 'operations.php', 'label' => at_label('Operations', 'खर्च / कैश'), 'ownerOnly' => true],
    ['href' => 'reports.php', 'label' => at_label('Reports', 'रिपोर्ट्स'), 'ownerOnly' => true],
    ['href' => 'audit_logs.php', 'label' => at_label('Audit Log', 'ऑडिट लॉग'), 'ownerOnly' => true],
    ['href' => 'recycle_bin.php', 'label' => at_label('Recycle Bin', 'रीसायकल बिन'), 'ownerOnly' => true],
    ['href' => 'settings.php', 'label' => at_label('Settings', 'सेटिंग्स'), 'ownerOnly' => true],
    ['href' => 'users.php', 'label' => at_label('Staff', 'स्टाफ'), 'ownerOnly' => true],
];
?>
<header class="bg-blue-950 text-white shadow">
  <div class="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-3">
      <span class="w-9 h-9 rounded-lg bg-orange-500 text-white font-bold flex items-center justify-center">AT</span>
      <div>
        <div class="font-bold text-base leading-tight"><?= e(SHOP_NAME) ?></div>
        <div class="text-[11px] text-blue-200">
          <?= e($_SESSION['admin_name'] ?? 'User') ?> (<?= strtoupper(e($_SESSION['admin_role'] ?? 'staff')) ?>)
        </div>
      </div>
    </div>

    <div class="flex items-center gap-2 text-xs">
      <a href="?lang=<?= $lang === 'en' ? 'hi' : 'en' ?>" class="bg-blue-900 hover:bg-blue-800 border border-blue-700 px-2.5 py-1.5 rounded-lg font-semibold">
        <?= $lang === 'en' ? 'हिंदी' : 'English' ?>
      </a>
      <a href="../index.php" class="bg-blue-900 hover:bg-blue-800 px-3 py-1.5 rounded-lg">Public Store</a>
      <a href="logout.php" class="bg-orange-500 hover:bg-orange-600 px-3 py-1.5 rounded-lg font-semibold">Logout</a>
    </div>
  </div>

  <nav class="bg-blue-900/70 border-t border-blue-800">
    <div class="max-w-7xl mx-auto px-4 flex items-center gap-1 overflow-x-auto py-1.5 text-xs sm:text-sm">
      <?php foreach ($navItems as $item): ?>
        <?php if ($item['ownerOnly'] && !isOwner()) continue; ?>
        <?php $active = $currentScript === $item['href']; ?>
        <a href="<?= e($item['href']) ?>"
           class="px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors <?= $active ? 'bg-orange-500 text-white' : 'text-blue-100 hover:bg-blue-800' ?>">
          <?= e($item['label']) ?>
        </a>
      <?php endforeach; ?>
    </div>
  </nav>
</header>
