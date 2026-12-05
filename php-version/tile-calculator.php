<?php
$pageTitle = 'Tile & Pipe Calculator | ' . 'Agrawal Traders';
require_once __DIR__ . '/includes/header.php';
?>

<div class="max-w-5xl mx-auto px-4 py-10 space-y-10">
  <div>
    <h1 class="font-heading text-3xl font-bold text-slate-900 mb-2">Tile &amp; Pipe Estimator</h1>
    <p class="text-slate-600 text-sm">Calculate exact tile boxes, adhesive, grout, or pipe lengths for your project.</p>
  </div>

  <!-- Tile Calculator -->
  <div class="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-8">
    <div class="space-y-4">
      <h2 class="font-heading text-xl font-bold text-primary-900">1. Tile Box Calculator</h2>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Room Length (ft)</label>
          <input id="roomL" type="number" value="12" min="1" step="0.5" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" oninput="calcTiles()" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Room Width (ft)</label>
          <input id="roomW" type="number" value="10" min="1" step="0.5" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" oninput="calcTiles()" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Tile Size (sq.ft per box)</label>
        <select id="tileBoxSqft" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white" onchange="calcTiles()">
          <option value="15.5">600 × 600 mm (4 pcs / 15.5 sq.ft)</option>
          <option value="20.66">800 × 800 mm (3 pcs / 20.66 sq.ft)</option>
          <option value="9.68">300 × 600 mm (5 pcs / 9.68 sq.ft)</option>
          <option value="9.0">300 × 450 mm (6 pcs / 9.0 sq.ft)</option>
          <option value="8.7">300 × 300 mm Parking (9 pcs / 8.7 sq.ft)</option>
        </select>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Wastage %</label>
        <input id="wastage" type="number" value="10" min="0" max="30" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" oninput="calcTiles()" />
      </div>
    </div>

    <div class="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-3 flex flex-col justify-center">
      <div class="flex justify-between text-sm"><span>Room Area:</span><strong id="outArea">120 sq.ft</strong></div>
      <div class="flex justify-between text-sm"><span>With Wastage:</span><strong id="outAreaW">132 sq.ft</strong></div>
      <div class="flex justify-between text-lg text-primary-900 border-t border-slate-200 pt-3"><span>Boxes Needed:</span><strong id="outBoxes">9 boxes</strong></div>
      <div class="flex justify-between text-sm text-slate-600"><span>Est. Tile Adhesive (20kg bags):</span><strong id="outAdh">3 bags</strong></div>
      <div class="flex justify-between text-sm text-slate-600"><span>Est. Grout (1kg):</span><strong id="outGrout">2 kg</strong></div>
    </div>
  </div>

  <!-- Pipe Estimator -->
  <div class="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
    <div class="space-y-4">
      <h2 class="font-heading text-xl font-bold text-primary-900">2. Pipe Length Estimator</h2>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Total Run (metres)</label>
          <input id="pipeRun" type="number" value="30" min="1" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" oninput="calcPipes()" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Pipe Length</label>
          <select id="pipeLen" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white" onchange="calcPipes()">
            <option value="3">3 Metres (CPVC / UPVC)</option>
            <option value="6">6 Metres (Agri / GI)</option>
          </select>
        </div>
      </div>
    </div>
    <div class="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
      <div class="flex justify-between text-lg text-primary-900"><span>Pipes Required:</span><strong id="outPipes">10 lengths</strong></div>
      <p class="text-xs text-slate-500">Tip: Don&apos;t forget to add elbows, tees, couplers, and solvent cement!</p>
    </div>
  </div>
</div>

<script>
function calcTiles() {
  const l = parseFloat(document.getElementById('roomL').value) || 0;
  const w = parseFloat(document.getElementById('roomW').value) || 0;
  const boxSqft = parseFloat(document.getElementById('tileBoxSqft').value) || 15.5;
  const wast = parseFloat(document.getElementById('wastage').value) || 0;
  const area = l * w;
  const withW = area * (1 + wast / 100);
  const boxes = Math.ceil(withW / boxSqft);
  const adh = Math.max(1, Math.ceil(withW / 45));
  const grout = Math.max(1, Math.ceil(withW / 70));
  document.getElementById('outArea').textContent = area.toFixed(1) + ' sq.ft';
  document.getElementById('outAreaW').textContent = withW.toFixed(1) + ' sq.ft';
  document.getElementById('outBoxes').textContent = boxes + ' boxes';
  document.getElementById('outAdh').textContent = adh + ' bags';
  document.getElementById('outGrout').textContent = grout + ' kg';
}
function calcPipes() {
  const run = parseFloat(document.getElementById('pipeRun').value) || 0;
  const len = parseFloat(document.getElementById('pipeLen').value) || 3;
  document.getElementById('outPipes').textContent = Math.ceil(run / len) + ' lengths';
}
calcTiles();
calcPipes();
</script>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
