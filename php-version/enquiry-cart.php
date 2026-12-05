<?php
require_once __DIR__ . '/config/config.php';

if (!isset($_SESSION['cart'])) $_SESSION['cart'] = [];

if (isset($_GET['remove'])) {
    unset($_SESSION['cart'][(string)$_GET['remove']]);
    header('Location: enquiry-cart.php');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['update_qty'])) {
    foreach ($_POST['qty'] ?? [] as $k => $v) {
        $q = (int)$v;
        if ($q <= 0) unset($_SESSION['cart'][$k]);
        elseif (isset($_SESSION['cart'][$k])) $_SESSION['cart'][$k]['quantity'] = $q;
    }
    header('Location: enquiry-cart.php');
    exit;
}

$savedMsg = '';
$errMsg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['save_quote'])) {
    $name = trim($_POST['customer_name'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $ctype = $_POST['customer_type'] ?? 'Homeowner';
    $msg = trim($_POST['message'] ?? '');

    if (strlen($name) < 2 || strlen($phone) < 8) {
        $errMsg = 'Please enter a valid name and phone number.';
    } elseif (!empty($_SESSION['cart'])) {
        $pdo = getDB();
        $stmt = $pdo->prepare("INSERT INTO enquiries (customer_name, phone, customer_type, message, source, status) VALUES (?, ?, ?, ?, 'cart', 'New')");
        $stmt->execute([$name, $phone, $ctype, $msg]);
        $enquiryId = (int)$pdo->lastInsertId();

        $itemStmt = $pdo->prepare("INSERT INTO enquiry_items (enquiry_id, product_id, product_name, unit_label, quantity) VALUES (?, ?, ?, ?, ?)");
        foreach ($_SESSION['cart'] as $item) {
            $itemStmt->execute([$enquiryId, $item['product_id'], $item['name'], $item['unit_label'], $item['quantity']]);
        }
        $_SESSION['cart'] = [];
        $savedMsg = 'Quote request #' . $enquiryId . ' saved to database! Our team will contact you shortly.';
    }
}

$pageTitle = 'Enquiry Cart | ' . SHOP_NAME;
require_once __DIR__ . '/includes/header.php';

$cart = $_SESSION['cart'];
$waLines = ["Hello " . SHOP_NAME . "! Quote request:"];
$i = 1;
foreach ($cart as $item) {
    $waLines[] = $i++ . ". " . $item['name'] . " × " . $item['quantity'] . " " . $item['unit_label'];
}
$waUrl = buildWhatsAppUrl(implode("\n", $waLines));
?>

<div class="max-w-6xl mx-auto px-4 py-8">
  <h1 class="font-heading text-2xl sm:text-3xl font-bold text-slate-900 mb-6">Enquiry Cart</h1>

  <?php if ($savedMsg): ?>
    <div class="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium"><?= e($savedMsg) ?></div>
  <?php endif; ?>
  <?php if ($errMsg): ?>
    <div class="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium"><?= e($errMsg) ?></div>
  <?php endif; ?>

  <?php if (empty($cart)): ?>
    <div class="bg-white border border-slate-200 rounded-xl p-12 text-center">
      <p class="text-slate-600 mb-4">Your enquiry cart is empty.</p>
      <a href="catalogue.php" class="bg-primary-800 text-white font-semibold px-6 py-3 rounded-xl inline-block">Browse Catalogue</a>
    </div>
  <?php else: ?>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <form method="POST" class="lg:col-span-2 space-y-3">
        <?php foreach ($cart as $key => $item): ?>
          <div class="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <a href="product.php?slug=<?= e($item['slug']) ?>" class="font-heading font-semibold text-slate-900 hover:text-primary-800"><?= e($item['name']) ?></a>
              <p class="text-xs text-slate-500">Unit: <?= e($item['unit_label']) ?></p>
            </div>
            <div class="flex items-center gap-3">
              <input type="number" name="qty[<?= e($key) ?>]" value="<?= (int)$item['quantity'] ?>" min="0" class="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
              <a href="enquiry-cart.php?remove=<?= e($key) ?>" class="text-xs text-red-600 font-semibold hover:underline">Remove</a>
            </div>
          </div>
        <?php endforeach; ?>
        <button type="submit" name="update_qty" value="1" class="bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg">Update Quantities</button>
      </form>

      <div class="bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
        <a href="<?= e($waUrl) ?>" target="_blank" rel="noopener noreferrer"
           class="block text-center bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 rounded-xl">
          Send All on WhatsApp
        </a>
        <div class="text-center text-xs text-slate-400">OR SAVE TO DATABASE</div>
        <form method="POST" class="space-y-3">
          <input type="text" name="customer_name" required placeholder="Your Name *" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input type="tel" name="phone" required placeholder="Phone / WhatsApp *" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select name="customer_type" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            <option value="Homeowner">Homeowner</option>
            <option value="Contractor">Contractor</option>
            <option value="Plumber">Plumber</option>
            <option value="Builder">Builder</option>
          </select>
          <textarea name="message" rows="3" placeholder="Site location / notes..." class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
          <button type="submit" name="save_quote" value="1" class="w-full bg-primary-800 hover:bg-primary-900 text-white font-semibold py-3 rounded-xl">
            Save Quote Request
          </button>
        </form>
      </div>
    </div>
  <?php endif; ?>
</div>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
