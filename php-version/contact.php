<?php
require_once __DIR__ . '/config/config.php';

$saved = false;
$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim($_POST['customer_name'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $ctype = $_POST['customer_type'] ?? 'Homeowner';
    $msg = trim($_POST['message'] ?? '');

    if (strlen($name) < 2 || strlen($phone) < 8 || strlen($msg) < 3) {
        $error = 'Please fill in your name, phone number, and message.';
    } else {
        $pdo = getDB();
        $stmt = $pdo->prepare("INSERT INTO enquiries (customer_name, phone, email, customer_type, message, source, status) VALUES (?, ?, ?, ?, ?, 'contact', 'New')");
        $stmt->execute([$name, $phone, $email ?: null, $ctype, $msg]);
        $saved = true;
    }
}

$pageTitle = 'Contact Us | ' . SHOP_NAME;
require_once __DIR__ . '/includes/header.php';
?>

<div class="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
  <div class="bg-white border border-slate-200 rounded-xl p-6 space-y-3 h-fit">
    <h1 class="font-heading text-2xl font-bold text-slate-900"><?= e(SHOP_NAME) ?></h1>
    <p class="text-sm text-slate-600"><?= e(SHOP_ADDRESS) ?></p>
    <p class="text-sm"><strong>Phone:</strong> <a href="tel:<?= e(SHOP_PHONE) ?>" class="text-primary-800 font-semibold"><?= e(SHOP_PHONE) ?></a></p>
    <p class="text-sm"><strong>Timings:</strong> <?= e(SHOP_TIMINGS) ?></p>
    <p class="text-sm"><strong>GSTIN:</strong> <?= e(SHOP_GST) ?></p>
  </div>

  <div class="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
    <h2 class="font-heading text-xl font-bold text-slate-900 mb-4">Send an Enquiry</h2>
    <?php if ($saved): ?>
      <div class="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">Thank you! Your enquiry has been saved.</div>
    <?php endif; ?>
    <?php if ($error): ?>
      <div class="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"><?= e($error) ?></div>
    <?php endif; ?>

    <form method="POST" class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <input type="text" name="customer_name" required placeholder="Full Name *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="tel" name="phone" required placeholder="Phone / WhatsApp *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <input type="email" name="email" placeholder="Email (Optional)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select name="customer_type" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option value="Homeowner">Homeowner</option>
          <option value="Contractor">Contractor</option>
          <option value="Plumber">Plumber</option>
          <option value="Builder">Builder</option>
        </select>
      </div>
      <textarea name="message" rows="4" required placeholder="Requirement / Message *" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
      <button type="submit" class="bg-accent-500 hover:bg-accent-600 text-white font-semibold px-6 py-2.5 rounded-xl">Send Enquiry</button>
    </form>
  </div>
</div>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
