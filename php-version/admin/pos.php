<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner', 'staff']);
$pdo = getDB();
$settings = getShopSettings();

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['complete_sale'])) {
    verifyCsrf();

    $cartJson = $_POST['cart_json'] ?? '[]';
    $cartItems = json_decode($cartJson, true);
    $customerId = (int)($_POST['customer_id'] ?? 1);
    $newCustName = trim($_POST['new_customer_name'] ?? '');
    $newCustPhone = trim($_POST['new_customer_phone'] ?? '');
    $custGstin = trim($_POST['customer_gstin'] ?? '');
    $paymentMode = $_POST['payment_mode'] ?? 'cash';
    $taxType = ($_POST['tax_type'] ?? 'cgst_sgst') === 'igst' ? 'igst' : 'cgst_sgst';
    $priceTier = in_array($_POST['price_tier'] ?? 'retail', ['retail', 'wholesale', 'contractor'], true) ? $_POST['price_tier'] : 'retail';
    $overallDiscount = max(0, (float)($_POST['overall_discount'] ?? 0));
    $paidInput = ($_POST['paid_amount'] ?? '') !== '' ? max(0, (float)$_POST['paid_amount']) : null;

    if (!is_array($cartItems) || count($cartItems) === 0) {
        $error = 'Please add at least one item to the bill.';
    } else {
        $pdo->beginTransaction();
        try {
            if ($newCustName !== '' && $newCustPhone !== '') {
                $chk = $pdo->prepare("SELECT id FROM customers WHERE phone = ? LIMIT 1");
                $chk->execute([$newCustPhone]);
                $existingId = $chk->fetchColumn();
                if ($existingId) {
                    $customerId = (int)$existingId;
                } else {
                    $pdo->prepare("INSERT INTO customers (name, phone, gst_no) VALUES (?, ?, ?)")->execute([$newCustName, $newCustPhone, $custGstin ?: null]);
                    $customerId = (int)$pdo->lastInsertId();
                }
            }

            $custStmt = $pdo->prepare("SELECT id, name, phone, gst_no FROM customers WHERE id = ? LIMIT 1");
            $custStmt->execute([$customerId]);
            $customer = $custStmt->fetch() ?: ['id' => null, 'name' => 'Walk-in Customer', 'phone' => '', 'gst_no' => ''];
            $finalGstin = $custGstin ?: ($customer['gst_no'] ?? null);

            $setRow = $pdo->query("SELECT invoice_prefix, next_invoice_number, gst_mode, allow_negative_stock FROM settings LIMIT 1 FOR UPDATE")->fetch();
            $prefix = $setRow['invoice_prefix'] ?? 'AT';
            $nextNo = (int)($setRow['next_invoice_number'] ?? 1);
            $gstMode = $setRow['gst_mode'] ?? 'exclusive';
            $allowNeg = (int)($setRow['allow_negative_stock'] ?? 0) === 1;
            $invoiceNumber = $prefix . '-' . str_pad((string)$nextNo, 4, '0', STR_PAD_LEFT);
            $shareToken = bin2hex(random_bytes(16));

            $subtotal = 0.0;
            $totalTax = 0.0;
            $preparedLines = [];

            foreach ($cartItems as $line) {
                $pid = (int)($line['id'] ?? 0);
                $qty = (float)($line['qty'] ?? 0);
                $convFactor = max(0.0001, (float)($line['conv'] ?? 1));
                $baseQtyDeduct = $qty * $convFactor;
                $itemDisc = max(0, (float)($line['discount'] ?? 0));
                if ($pid <= 0 || $qty <= 0) continue;

                $pStmt = $pdo->prepare("SELECT p.*, u.short_label AS unit_label FROM products p LEFT JOIN units u ON u.id = p.unit_id WHERE p.id = ? FOR UPDATE");
                $pStmt->execute([$pid]);
                $prod = $pStmt->fetch();
                if (!$prod) throw new RuntimeException("Product #$pid not found.");

                $avail = (float)$prod['stock_qty'];
                if (!$allowNeg && $avail < $baseQtyDeduct) {
                    throw new RuntimeException("Insufficient stock for {$prod['name']} (Available: $avail).");
                }

                $unitPrice = (float)($line['price'] ?? $prod['selling_price'] ?? 0);
                $gstPct = (float)$prod['gst_percent'];
                $gross = max(0, ($unitPrice * $qty) - $itemDisc);

                if ($gstMode === 'inclusive') {
                    $baseLine = $gross / (1 + ($gstPct / 100));
                    $lineTax = $gross - $baseLine;
                    $lineTotal = $gross;
                } else {
                    $baseLine = $gross;
                    $lineTax = $baseLine * ($gstPct / 100);
                    $lineTotal = $baseLine + $lineTax;
                }

                $subtotal += $baseLine;
                $totalTax += $lineTax;

                $preparedLines[] = [
                    'product_id' => $pid,
                    'product_name' => $prod['name'],
                    'hsn_code' => $prod['hsn_code'] ?? null,
                    'unit_label' => $line['unit'] ?? ($prod['unit_label'] ?? 'pc'),
                    'quantity' => $qty,
                    'base_deduct' => $baseQtyDeduct,
                    'unit_price' => $unitPrice,
                    'purchase_price' => (float)$prod['purchase_price'],
                    'discount_amount' => $itemDisc,
                    'gst_percent' => $gstPct,
                    'tax_amount' => round($lineTax, 2),
                    'line_total' => round($lineTotal, 2),
                    'new_stock' => $avail - $baseQtyDeduct,
                ];
            }

            if (empty($preparedLines)) throw new RuntimeException('No valid items in bill.');

            $grandTotal = max(0, round($subtotal + $totalTax - $overallDiscount, 2));
            $paidAmount = $paymentMode === 'credit'
                ? ($paidInput !== null ? min($grandTotal, $paidInput) : 0.0)
                : ($paidInput !== null ? min($grandTotal, $paidInput) : $grandTotal);
            $due = round($grandTotal - $paidAmount, 2);
            $invStatus = $due <= 0.01 ? 'paid' : ($paidAmount > 0 ? 'partial' : 'unpaid');

            $invStmt = $pdo->prepare("INSERT INTO invoices (invoice_number, customer_id, customer_name, customer_phone, customer_gstin, subtotal, discount_amount, tax_amount, tax_type, grand_total, paid_amount, payment_mode, price_tier, status, share_token, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $invStmt->execute([
                $invoiceNumber, $customer['id'], $customer['name'], $customer['phone'], $finalGstin,
                round($subtotal, 2), round($overallDiscount, 2), round($totalTax, 2), $taxType,
                $grandTotal, $paidAmount, $paymentMode, $priceTier, $invStatus, $shareToken, $auth['id'],
            ]);
            $invoiceId = (int)$pdo->lastInsertId();

            $lineStmt = $pdo->prepare("INSERT INTO invoice_items (invoice_id, product_id, product_name, hsn_code, unit_label, quantity, unit_price, purchase_price, discount_amount, gst_percent, tax_amount, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stockUpd = $pdo->prepare("UPDATE products SET stock_qty = ?, in_stock = ? WHERE id = ?");
            $movStmt = $pdo->prepare("INSERT INTO stock_movements (product_id, type, qty_change, balance_after, reference_type, reference_id, reason, created_by) VALUES (?, 'out', ?, ?, 'invoice', ?, ?, ?)");

            foreach ($preparedLines as $pl) {
                $lineStmt->execute([
                    $invoiceId, $pl['product_id'], $pl['product_name'], $pl['hsn_code'], $pl['unit_label'],
                    $pl['quantity'], $pl['unit_price'], $pl['purchase_price'],
                    $pl['discount_amount'], $pl['gst_percent'], $pl['tax_amount'], $pl['line_total'],
                ]);
                $stockUpd->execute([$pl['new_stock'], $pl['new_stock'] > 0 ? 1 : 0, $pl['product_id']]);
                $movStmt->execute([$pl['product_id'], -$pl['base_deduct'], $pl['new_stock'], $invoiceId, "Sale $invoiceNumber", $auth['id']]);
            }

            if ($due > 0 && !empty($customer['id'])) {
                $pdo->prepare("UPDATE customers SET outstanding_balance = outstanding_balance + ? WHERE id = ?")->execute([$due, $customer['id']]);
            }

            $pdo->prepare("UPDATE settings SET next_invoice_number = next_invoice_number + 1")->execute();
            logAudit($pdo, 'create_invoice', 'invoices', $invoiceId, null, ['invoice_number' => $invoiceNumber, 'grand_total' => $grandTotal]);
            $pdo->commit();

            header("Location: invoice_print.php?id=$invoiceId");
            exit;
        } catch (Throwable $ex) {
            $pdo->rollBack();
            $error = $ex->getMessage();
        }
    }
}

$catalogProducts = $pdo->query("
    SELECT p.id, p.name, p.sku, p.barcode, p.hsn_code, p.selling_price, p.retail_price, p.wholesale_price, p.contractor_price, p.gst_percent, p.stock_qty, u.short_label AS unit_label
    FROM products p
    LEFT JOIN units u ON u.id = p.unit_id
    WHERE p.deleted_at IS NULL
    ORDER BY p.name ASC
")->fetchAll();
$customers = $pdo->query("SELECT id, name, phone, gst_no, outstanding_balance FROM customers WHERE deleted_at IS NULL ORDER BY id ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>POS Billing | <?= e(SHOP_NAME) ?></title>
  <link rel="manifest" href="../manifest.json" />
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-100 text-slate-900">
  <?php require_once __DIR__ . '/../includes/admin_nav.php'; ?>

  <main class="max-w-7xl mx-auto px-4 py-4 space-y-3">
    <!-- Offline Queue Banner + Shortcuts -->
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded-xl px-4 py-2">
      <div class="text-slate-600">
        Shortcuts: <strong>F2</strong> Search | <strong>F8</strong> Complete Sale | <strong>Esc</strong> Clear Search
      </div>
      <div class="flex items-center gap-2">
        <span id="netStatus" class="font-bold text-emerald-700">● Online</span>
        <button type="button" id="syncBtn" onclick="syncOfflineQueue()" class="hidden bg-orange-500 text-white px-3 py-1 rounded-lg font-semibold">Sync Offline Bills</button>
      </div>
    </div>

    <?php if ($error): ?>
      <div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold"><?= e($error) ?></div>
    <?php endif; ?>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h1 class="font-bold text-lg text-blue-950"><?= at_label('Quick Item Search (Name / SKU / Barcode)', 'सामान खोजें (नाम / SKU / बारकोड)') ?></h1>
          <select id="priceTier" onchange="applyTierToCart()" class="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-900">
            <option value="retail">Retail Tier</option>
            <option value="wholesale">Wholesale Tier</option>
            <option value="contractor">Contractor Tier</option>
          </select>
        </div>
        <input id="posSearch" type="search" autofocus placeholder="Scan barcode or type item name / SKU (F2)..."
          class="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
          oninput="renderCatalog()" onkeydown="handleBarcodeEnter(event)" />

        <div id="catalogGrid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto pr-1"></div>
      </div>

      <form id="posForm" method="POST" onsubmit="return prepareCheckout()" class="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4">
        <?= csrfField() ?>
        <input type="hidden" name="cart_json" id="cartJson" />
        <input type="hidden" name="price_tier" id="hiddenTier" value="retail" />

        <div class="space-y-3">
          <h2 class="font-bold text-lg text-blue-950 border-b border-slate-100 pb-2"><?= at_label('Current Bill', 'वर्तमान बिल') ?></h2>
          <div id="cartLines" class="space-y-2 max-h-56 overflow-y-auto text-sm"></div>
        </div>

        <div class="border-t border-slate-200 pt-3 space-y-2.5 text-sm">
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Customer</label>
              <select name="customer_id" class="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white">
                <?php foreach ($customers as $c): ?>
                  <option value="<?= (int)$c['id'] ?>"><?= e($c['name']) ?> (<?= e($c['phone']) ?>)</option>
                <?php endforeach; ?>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Payment / Tax</label>
              <div class="grid grid-cols-2 gap-1">
                <select name="payment_mode" class="rounded-lg border border-slate-300 px-1.5 py-1.5 text-xs bg-white">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="credit">Udhaar</option>
                </select>
                <select name="tax_type" class="rounded-lg border border-slate-300 px-1.5 py-1.5 text-xs bg-white">
                  <option value="cgst_sgst">CGST+SGST</option>
                  <option value="igst">IGST</option>
                </select>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-1.5">
            <input type="text" name="new_customer_name" placeholder="New Cust Name" class="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
            <input type="tel" name="new_customer_phone" placeholder="Phone" class="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
            <input type="text" name="customer_gstin" placeholder="Cust GSTIN" class="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Overall Disc (₹)</label>
              <input type="number" step="0.01" min="0" name="overall_discount" id="overallDisc" value="0" oninput="recalcTotals()" class="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Paid Amount (₹)</label>
              <input type="number" step="0.01" min="0" name="paid_amount" id="paidAmount" placeholder="Auto" class="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            </div>
          </div>

          <div class="bg-slate-50 rounded-xl p-3 space-y-1 text-xs">
            <div class="flex justify-between"><span>Taxable Subtotal:</span><strong id="lblSub">₹0.00</strong></div>
            <div class="flex justify-between"><span>GST Tax:</span><strong id="lblTax">₹0.00</strong></div>
            <div class="flex justify-between text-base text-blue-950 border-t border-slate-200 pt-1.5">
              <span class="font-bold">Grand Total:</span><strong id="lblGrand">₹0.00</strong>
            </div>
          </div>

          <button id="btnCheckout" type="submit" name="complete_sale" value="1" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 rounded-xl text-sm shadow">
            <?= at_label('Generate Invoice & Print (F8)', 'बिल बनाएं और प्रिंट करें (F8)') ?>
          </button>
        </div>
      </form>
    </div>
  </main>

  <script>
    const PRODUCTS = <?= json_encode($catalogProducts) ?>;
    const GST_MODE = <?= json_encode($settings['gst_mode'] ?? 'exclusive') ?>;
    const ALLOW_NEG = <?= (int)($settings['allow_negative_stock'] ?? 0) === 1 ? 'true' : 'false' ?>;
    let cart = [];

    function getTierPrice(p) {
      const tier = document.getElementById('priceTier').value;
      if (tier === 'wholesale' && p.wholesale_price) return parseFloat(p.wholesale_price);
      if (tier === 'contractor' && p.contractor_price) return parseFloat(p.contractor_price);
      return parseFloat(p.retail_price || p.selling_price || 0);
    }

    function applyTierToCart() {
      document.getElementById('hiddenTier').value = document.getElementById('priceTier').value;
      cart.forEach(c => {
        const p = PRODUCTS.find(x => Number(x.id) === Number(c.id));
        if (p) c.price = getTierPrice(p);
      });
      renderCatalog();
      renderCart();
    }

    function renderCatalog() {
      const q = document.getElementById('posSearch').value.trim().toLowerCase();
      const list = PRODUCTS.filter(p => {
        if (!q) return true;
        return (p.name || '').toLowerCase().includes(q)
          || (p.sku || '').toLowerCase().includes(q)
          || (p.barcode || '').toLowerCase().includes(q);
      }).slice(0, 40);

      document.getElementById('catalogGrid').innerHTML = list.map(p => {
        const stock = parseFloat(p.stock_qty || 0);
        const rate = getTierPrice(p);
        const badge = stock <= 0
          ? '<span class="text-[11px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">Out: 0</span>'
          : `<span class="text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">${stock} ${p.unit_label || 'pc'}</span>`;
        return `
          <button type="button" onclick="addToCart(${p.id})"
            class="text-left border border-slate-200 hover:border-blue-700 rounded-xl p-3 bg-slate-50 hover:bg-white flex flex-col justify-between">
            <div>
              <div class="font-semibold text-sm text-slate-900 line-clamp-1">${p.name}</div>
              <div class="text-[11px] text-slate-500">HSN: ${p.hsn_code || '-'} | GST: ${p.gst_percent}%</div>
            </div>
            <div class="flex items-center justify-between mt-2">
              <span class="font-bold text-blue-900 text-sm">₹${rate.toFixed(2)}</span>
              ${badge}
            </div>
          </button>`;
      }).join('');
    }

    function handleBarcodeEnter(e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const q = e.target.value.trim().toLowerCase();
      const exact = PRODUCTS.find(p => (p.barcode || '').toLowerCase() === q || (p.sku || '').toLowerCase() === q);
      if (exact) { addToCart(exact.id); e.target.value = ''; renderCatalog(); }
    }

    function addToCart(id) {
      const p = PRODUCTS.find(x => Number(x.id) === Number(id));
      if (!p) return;
      const avail = parseFloat(p.stock_qty || 0);
      const existing = cart.find(c => c.id === p.id);
      const nextQty = existing ? existing.qty + 1 : 1;
      if (avail < nextQty && !ALLOW_NEG) {
        alert(`Insufficient stock for ${p.name} (Available: ${avail})`);
        return;
      }
      if (existing) existing.qty = nextQty;
      else cart.push({ id: p.id, name: p.name, unit: p.unit_label || 'pc', price: getTierPrice(p), gst: parseFloat(p.gst_percent || 18), qty: 1, discount: 0, conv: 1 });
      renderCart();
    }

    function updateLine(idx, field, val) {
      cart[idx][field] = Math.max(0, parseFloat(val) || 0);
      if (field === 'qty' && cart[idx].qty <= 0) cart.splice(idx, 1);
      renderCart();
    }

    function renderCart() {
      const box = document.getElementById('cartLines');
      box.innerHTML = cart.length === 0
        ? '<p class="text-slate-400 text-xs py-4 text-center">Click an item on the left to add to bill.</p>'
        : cart.map((c, i) => `
          <div class="border border-slate-200 rounded-lg p-2 bg-slate-50 space-y-1">
            <div class="flex justify-between font-semibold text-xs">
              <span class="truncate pr-2">${c.name}</span>
              <button type="button" onclick="cart.splice(${i},1);renderCart();" class="text-red-600">×</button>
            </div>
            <div class="grid grid-cols-3 gap-1.5 text-xs">
              <div><label class="text-[10px] text-slate-500">Qty (${c.unit})</label><input type="number" step="0.01" value="${c.qty}" onchange="updateLine(${i},'qty',this.value)" class="w-full rounded border px-1.5 py-1" /></div>
              <div><label class="text-[10px] text-slate-500">Rate (₹)</label><input type="number" step="0.01" value="${c.price}" onchange="updateLine(${i},'price',this.value)" class="w-full rounded border px-1.5 py-1" /></div>
              <div><label class="text-[10px] text-slate-500">Disc (₹)</label><input type="number" step="0.01" value="${c.discount}" onchange="updateLine(${i},'discount',this.value)" class="w-full rounded border px-1.5 py-1" /></div>
            </div>
          </div>`).join('');
      recalcTotals();
    }

    function recalcTotals() {
      let sub = 0, tax = 0;
      cart.forEach(c => {
        const gross = Math.max(0, (c.price * c.qty) - c.discount);
        if (GST_MODE === 'inclusive') { const base = gross / (1 + c.gst / 100); sub += base; tax += (gross - base); }
        else { sub += gross; tax += gross * (c.gst / 100); }
      });
      const disc = parseFloat(document.getElementById('overallDisc').value) || 0;
      const grand = Math.max(0, sub + tax - disc);
      document.getElementById('lblSub').textContent = '₹' + sub.toFixed(2);
      document.getElementById('lblTax').textContent = '₹' + tax.toFixed(2);
      document.getElementById('lblGrand').textContent = '₹' + grand.toFixed(2);
    }

    function prepareCheckout() {
      if (cart.length === 0) { alert('Add at least one item.'); return false; }
      if (!navigator.onLine) {
        const q = JSON.parse(localStorage.getItem('at_offline_bills') || '[]');
        q.push({ tempId: 'OFFLINE-' + Date.now(), cart, tier: document.getElementById('priceTier').value, createdAt: new Date().toISOString() });
        localStorage.setItem('at_offline_bills', JSON.stringify(q));
        cart = []; renderCart(); updateNetStatus();
        alert('You are offline! Bill saved to local Offline Queue and will sync when back online.');
        return false;
      }
      document.getElementById('cartJson').value = JSON.stringify(cart);
      return true;
    }

    function updateNetStatus() {
      const online = navigator.onLine;
      const el = document.getElementById('netStatus');
      el.textContent = online ? '● Online' : '● Offline Mode';
      el.className = online ? 'font-bold text-emerald-700' : 'font-bold text-red-600';
      const q = JSON.parse(localStorage.getItem('at_offline_bills') || '[]');
      const syncBtn = document.getElementById('syncBtn');
      if (online && q.length > 0) {
        syncBtn.classList.remove('hidden');
        syncBtn.textContent = `Sync ${q.length} Offline Bill(s)`;
      } else {
        syncBtn.classList.add('hidden');
      }
    }

    function syncOfflineQueue() {
      const q = JSON.parse(localStorage.getItem('at_offline_bills') || '[]');
      if (q.length === 0) return;
      const first = q.shift();
      localStorage.setItem('at_offline_bills', JSON.stringify(q));
      cart = first.cart;
      document.getElementById('cartJson').value = JSON.stringify(cart);
      document.getElementById('posForm').submit();
    }

    window.addEventListener('online', updateNetStatus);
    window.addEventListener('offline', updateNetStatus);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F2') { e.preventDefault(); document.getElementById('posSearch').focus(); }
      if (e.key === 'F8') { e.preventDefault(); document.getElementById('btnCheckout').click(); }
      if (e.key === 'Escape') { document.getElementById('posSearch').value = ''; renderCatalog(); }
    });
    if ('serviceWorker' in navigator) { navigator.serviceWorker.register('../sw.js').catch(() => {}); }

    renderCatalog();
    renderCart();
    updateNetStatus();
  </script>
</body>
</html>
