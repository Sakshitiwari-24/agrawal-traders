<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner', 'staff']);
$pdo = getDB();

$flash = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();

    if (isset($_POST['add_customer'])) {
        $name = trim($_POST['name'] ?? '');
        $phone = trim($_POST['phone'] ?? '');
        $address = trim($_POST['address'] ?? '');
        $gst = trim($_POST['gst_no'] ?? '');

        if ($name !== '' && $phone !== '') {
            try {
                $pdo->prepare("INSERT INTO customers (name, phone, address, gst_no) VALUES (?, ?, ?, ?)")
                    ->execute([$name, $phone, $address ?: null, $gst ?: null]);
                $flash = 'Customer added.';
            } catch (Throwable $ex) {
                $error = 'Customer with this phone already exists.';
            }
        }
    }

    if (isset($_POST['record_payment'])) {
        $cid = (int)($_POST['customer_id'] ?? 0);
        $amt = max(0, (float)($_POST['amount'] ?? 0));
        $mode = $_POST['payment_mode'] ?? 'cash';
        $notes = trim($_POST['notes'] ?? '');

        if ($cid > 0 && $amt > 0) {
            $pdo->beginTransaction();
            try {
                $pdo->prepare("INSERT INTO customer_payments (customer_id, amount, payment_mode, notes, received_by) VALUES (?, ?, ?, ?, ?)")
                    ->execute([$cid, $amt, $mode, $notes ?: null, $auth['id']]);
                $pdo->prepare("UPDATE customers SET outstanding_balance = GREATEST(0, outstanding_balance - ?) WHERE id = ?")
                    ->execute([$amt, $cid]);
                $pdo->commit();
                $flash = 'Partial payment recorded and udhaar balance updated.';
            } catch (Throwable $ex) {
                $pdo->rollBack();
                $error = $ex->getMessage();
            }
        }
    }
}

$customers = $pdo->query("SELECT * FROM customers ORDER BY outstanding_balance DESC, id ASC")->fetchAll();
$payments = $pdo->query("SELECT cp.*, c.name AS customer_name FROM customer_payments cp JOIN customers c ON c.id = cp.customer_id ORDER BY cp.id DESC LIMIT 30")->fetchAll();
$totalUdhaar = array_sum(array_column($customers, 'outstanding_balance'));
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Customers &amp; Udhaar | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>
  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold"><?= at_label('Customers & Credit (Udhaar)', 'ग्राहक और उधार खाता') ?></h1>
      <div class="bg-orange-50 border border-orange-200 text-orange-800 px-4 py-2 rounded-xl text-sm font-bold">
        Total Outstanding Udhaar: &#8377;<?= number_format((float)$totalUdhaar, 2) ?>
      </div>
    </div>

    <?php if ($flash): ?><div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm"><?= e($flash) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"><?= e($error) ?></div><?php endif; ?>

    <!-- Add Customer -->
    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3">
      <?= csrfField() ?>
      <input type="text" name="name" required placeholder="Customer Name *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="tel" name="phone" required placeholder="Phone *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="text" name="address" placeholder="Address / Site" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="text" name="gst_no" placeholder="GSTIN (Optional)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <button type="submit" name="add_customer" value="1" class="bg-blue-900 text-white font-semibold rounded-lg text-sm py-2">Add Customer</button>
    </form>

    <!-- Customers & Partial Payment -->
    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr><th class="p-3">Customer</th><th class="p-3">Phone / Address</th><th class="p-3">Udhaar Balance</th><th class="p-3">Record Partial Payment</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <?php foreach ($customers as $c): ?>
            <tr>
              <td class="p-3 font-semibold"><?= e($c['name']) ?></td>
              <td class="p-3 text-xs text-slate-600"><?= e($c['phone']) ?><br /><?= e($c['address'] ?? '') ?></td>
              <td class="p-3 font-bold <?= (float)$c['outstanding_balance'] > 0 ? 'text-red-600' : 'text-emerald-700' ?>">
                &#8377;<?= number_format((float)$c['outstanding_balance'], 2) ?>
                <?php if ((float)$c['outstanding_balance'] > 0 && !empty($c['phone']) && $c['phone'] !== '0000000000'): ?>
                  <?php $remUrl = 'https://wa.me/91' . preg_replace('/\D+/', '', $c['phone']) . '?text=' . rawurlencode("Hello {$c['name']}, gentle reminder from " . SHOP_NAME . ": your pending udhaar balance is ₹" . number_format((float)$c['outstanding_balance'], 2) . ". Please clear it at your convenience. Thank you!"); ?>
                  <div><a href="<?= e($remUrl) ?>" target="_blank" class="text-[11px] font-semibold text-emerald-700 hover:underline">Send WhatsApp Reminder</a></div>
                <?php endif; ?>
              </td>
              <td class="p-3">
                <?php if ((int)$c['id'] > 1): ?>
                  <form method="POST" class="flex flex-wrap gap-1.5">
                    <?= csrfField() ?>
                    <input type="hidden" name="customer_id" value="<?= (int)$c['id'] ?>" />
                    <input type="number" step="0.01" min="1" name="amount" required placeholder="Amount ₹" class="w-24 rounded border border-slate-300 text-xs px-2 py-1" />
                    <select name="payment_mode" class="rounded border border-slate-300 text-xs px-2 py-1 bg-white">
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="bank">Bank</option>
                    </select>
                    <input type="text" name="notes" placeholder="Notes" class="w-28 rounded border border-slate-300 text-xs px-2 py-1" />
                    <button type="submit" name="record_payment" value="1" class="bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded">Receive</button>
                  </form>
                <?php endif; ?>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>

    <!-- Payment History -->
    <div class="bg-white border border-slate-200 rounded-xl p-5">
      <h2 class="font-bold text-base mb-3">Recent Customer Payment History</h2>
      <?php if (empty($payments)): ?>
        <p class="text-xs text-slate-500">No payments recorded yet.</p>
      <?php else: ?>
        <ul class="divide-y divide-slate-100 text-sm">
          <?php foreach ($payments as $p): ?>
            <li class="py-2 flex justify-between">
              <span><strong><?= e($p['customer_name']) ?></strong> — <?= strtoupper(e($p['payment_mode'])) ?> <?= $p['notes'] ? '(' . e($p['notes']) . ')' : '' ?></span>
              <span class="font-semibold text-emerald-700">&#8377;<?= number_format((float)$p['amount'], 2) ?> <span class="text-xs text-slate-400 font-normal"><?= e($p['created_at']) ?></span></span>
            </li>
          <?php endforeach; ?>
        </ul>
      <?php endif; ?>
    </div>
  </main>
</body>
</html>
