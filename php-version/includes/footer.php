  </main>
  <footer class="bg-primary-900 text-slate-300 mt-16">
    <div class="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 sm:grid-cols-3 gap-8 text-sm">
      <div>
        <h3 class="font-heading font-bold text-white text-lg mb-2"><?= e(SHOP_NAME) ?></h3>
        <p class="text-slate-300">Complete range of genuine pipes, tiles, sanitaryware, bathroom fittings, water tanks &amp; hardware.</p>
        <p class="text-xs text-slate-400 mt-3">GSTIN: <?= e(SHOP_GST) ?></p>
      </div>
      <div>
        <h4 class="font-heading font-semibold text-white mb-2">Quick Links</h4>
        <ul class="space-y-1.5">
          <li><a href="catalogue.php" class="hover:text-white">Full Catalogue</a></li>
          <li><a href="tile-calculator.php" class="hover:text-white">Tile &amp; Pipe Calculator</a></li>
          <li><a href="enquiry-cart.php" class="hover:text-white">Enquiry Cart</a></li>
          <li><a href="contact.php" class="hover:text-white">Contact Us</a></li>
          <li><a href="admin/index.php" class="text-slate-400 hover:text-white">Admin Panel</a></li>
        </ul>
      </div>
      <div>
        <h4 class="font-heading font-semibold text-white mb-2">Store Contact</h4>
        <p><?= e(SHOP_ADDRESS) ?></p>
        <p class="mt-2">Phone: <a href="tel:<?= e(SHOP_PHONE) ?>" class="font-semibold text-white"><?= e(SHOP_PHONE) ?></a></p>
        <p class="mt-1"><?= e(SHOP_TIMINGS) ?></p>
      </div>
    </div>
    <div class="border-t border-primary-800 py-4 text-center text-xs text-slate-400">
      &copy; <?= date('Y') ?> <?= e(SHOP_NAME) ?>. All rights reserved.
    </div>
  </footer>

  <!-- Sticky WhatsApp Button -->
  <a href="<?= e(buildWhatsAppUrl('Hello ' . SHOP_NAME . '! I would like to enquire about hardware/sanitaryware items.')) ?>"
     target="_blank" rel="noopener noreferrer"
     class="fixed bottom-5 right-5 z-50 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-3 rounded-full shadow-lg text-sm">
    WhatsApp Us
  </a>
</body>
</html>
