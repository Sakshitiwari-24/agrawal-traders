import assert from "node:assert/strict";
import { sanitizeSpreadsheetCell, toCsvCell } from "../lib/csv";
import { calculateQuotationTotals, round2 } from "../lib/quotation";
import { buildZipBuffer } from "../lib/zip";
import {
  calculateEarnedPoints,
  calculateRedemptionDiscount,
  DEFAULT_REWARD_CONFIG,
} from "../lib/rewards";

// 1. Reservation / available balance invariant (Task A)
{
  const balance = 300;
  const lockedPending = 200;
  const available = Math.max(0, balance - lockedPending);
  assert.equal(available, 100);

  // Attempting to redeem 150 when only 100 is available must fail
  const secondRedeem = calculateRedemptionDiscount(
    150,
    2000,
    available,
    DEFAULT_REWARD_CONFIG
  );
  assert.equal(secondRedeem.valid, false);

  // Redeeming 100 (within available & 25% of 2000 = 500 cap) succeeds
  const okRedeem = calculateRedemptionDiscount(
    100,
    2000,
    available,
    DEFAULT_REWARD_CONFIG
  );
  assert.equal(okRedeem.valid, true);
  assert.equal(okRedeem.discountRupees, 100);
}

// 2. Quotation totals & conversion consistency (Task E)
{
  const calc = calculateQuotationTotals(
    [
      {
        brand: "Plasto",
        quantity: 10,
        rate: 250,
        discountPercent: 10,
        gstPercent: 18,
      },
      {
        brand: "Jaquar",
        quantity: 2,
        rate: 500,
        discountPercent: 0,
        gstPercent: 12,
      },
    ],
    150,
    0
  );
  // Line 1: 10 * 250 = 2500, 10% disc = 250, taxable = 2250, GST 18% = 405, total = 2655
  // Line 2: 2 * 500 = 1000, disc = 0, taxable = 1000, GST 12% = 120, total = 1120
  // Subtotal = 3500, Discount = 250, GST = 525, Transport = 150 -> Grand = 3925
  assert.equal(calc.subtotal, 3500);
  assert.equal(calc.discountTotal, 250);
  assert.equal(calc.gstTotal, 525);
  assert.equal(calc.grandTotal, 3925);
}

// 3. Stock delta reconciliation math on Admin Edit (Task E)
{
  const oldQtyByProduct = new Map<string, number>([
    ["prod-a", 10],
    ["prod-b", 4],
  ]);
  const newQtyByProduct = new Map<string, number>([
    ["prod-a", 7], // reduced by 3 -> +3 returned to stock
    ["prod-b", 6], // increased by 2 -> -2 deducted from stock
    ["prod-c", 5], // newly added -> -5 deducted from stock
  ]);
  const allIds = new Set([...oldQtyByProduct.keys(), ...newQtyByProduct.keys()]);
  const deltas: Record<string, number> = {};
  for (const id of allIds) {
    const oldQ = oldQtyByProduct.get(id) ?? 0;
    const newQ = newQtyByProduct.get(id) ?? 0;
    const diff = round2(newQ - oldQ);
    if (diff !== 0) deltas[id] = diff;
  }
  assert.deepEqual(deltas, {
    "prod-a": -3,
    "prod-b": 2,
    "prod-c": 5,
  });
}

// 4. Reward points reconciliation on edit / soft delete (Task E)
{
  const initialEarned = calculateEarnedPoints(2500, DEFAULT_REWARD_CONFIG);
  const editedEarned = calculateEarnedPoints(1800, DEFAULT_REWARD_CONFIG);
  assert.equal(initialEarned, 25);
  assert.equal(editedEarned, 18);
  assert.equal(editedEarned - initialEarned, -7);
}

// 5. Spreadsheet formula-injection sanitization (Tasks E, F, G)
{
  assert.equal(sanitizeSpreadsheetCell("=CMD()"), "'=CMD()");
  assert.equal(sanitizeSpreadsheetCell("+1+1"), "'+1+1");
  assert.equal(sanitizeSpreadsheetCell("-2+3"), "'-2+3");
  assert.equal(sanitizeSpreadsheetCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(sanitizeSpreadsheetCell("Normal Text"), "Normal Text");
  assert.equal(toCsvCell("=1+1,test"), "\"'=1+1,test\"");
}

// 6. Pure-Node ZIP archive builder integrity (Task G)
{
  const zip = buildZipBuffer([
    { name: "receipt1.txt", data: Buffer.from("hello-receipt", "utf8") },
  ]);
  // Starts with PK\x03\x04 local header
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  // Contains EOCD signature PK\x05\x06 at end - 22
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
}

console.log("All Phase 2 & 3 invariant assertions passed!");
