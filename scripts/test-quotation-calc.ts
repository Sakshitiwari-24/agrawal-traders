import assert from "node:assert/strict";
import {
  calculateLineItem,
  calculateQuotationTotals,
  computeEffectiveStatus,
  formatQuotationCode,
} from "../lib/quotation";

// 1. Line item math: discount, GST, netRate, below-cost & margin %
const line1 = calculateLineItem({
  brand: "Astral",
  quantity: 10,
  rate: 200,
  purchasePriceSnapshot: 150,
  discountPercent: 10,
  gstPercent: 18,
});
assert.equal(line1.gross, 2000);
assert.equal(line1.discountAmount, 200);
assert.equal(line1.taxable, 1800);
assert.equal(line1.gstAmount, 324);
assert.equal(line1.lineTotal, 2124);
assert.equal(line1.netRate, 180);
assert.equal(line1.isBelowCost, false);
assert.equal(line1.marginPercent, 16.67);

// Below-cost detection
const lineBelow = calculateLineItem({
  brand: "Jaquar",
  quantity: 2,
  rate: 500,
  purchasePriceSnapshot: 450,
  discountPercent: 15, // netRate = 425 < 450
  gstPercent: 18,
});
assert.equal(lineBelow.netRate, 425);
assert.equal(lineBelow.isBelowCost, true);

// 2. Multi-brand quotation totals, GST breakup, transport/other charges & roundOff
const totals = calculateQuotationTotals(
  [
    { brand: "Astral", quantity: 10, rate: 200, purchasePriceSnapshot: 150, discountPercent: 10, gstPercent: 18 },
    { brand: "Jaquar", quantity: 2, rate: 500, purchasePriceSnapshot: 380, discountPercent: 0, gstPercent: 18 },
    { brand: "Kajaria", quantity: 5, rate: 400.3, purchasePriceSnapshot: 300, discountPercent: 0, gstPercent: 12 },
  ],
  250,
  50
);
assert.equal(totals.brandGroups.length, 3);
assert.equal(totals.subtotal, 5001.5);
assert.equal(totals.discountTotal, 200);
assert.equal(totals.taxableTotal, 4801.5);
// GST: 18% on (1800 + 1000 = 2800) -> 504; 12% on 2001.5 -> 240.18
assert.equal(totals.gstBreakup.length, 2);
assert.equal(totals.gstTotal, 744.18);
assert.equal(totals.cgst, 372.09);
assert.equal(totals.sgst, 372.09);
// Pre-round: 4801.5 + 744.18 + 250 + 50 = 5845.68 -> rounded = 5846, roundOff = +0.32
assert.equal(totals.preRoundTotal, 5845.68);
assert.equal(totals.grandTotal, 5846);
assert.equal(totals.roundOff, 0.32);

// 3. Revision formatting & automatic expiry
assert.equal(formatQuotationCode("QT-2026-0001", 0), "QT-2026-0001");
assert.equal(formatQuotationCode("QT-2026-0001", 2), "QT-2026-0001-R2");

const yesterday = new Date(Date.now() - 86400000);
const tomorrow = new Date(Date.now() + 86400000);
assert.equal(
  computeEffectiveStatus({ status: "SENT", validUntil: yesterday }),
  "EXPIRED"
);
assert.equal(
  computeEffectiveStatus({ status: "ACCEPTED", validUntil: yesterday }),
  "ACCEPTED"
);
assert.equal(
  computeEffectiveStatus({ status: "SENT", validUntil: tomorrow }),
  "SENT"
);

console.log("All quotation calculation assertions passed!");
