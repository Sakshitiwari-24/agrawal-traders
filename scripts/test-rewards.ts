import assert from "node:assert/strict";
import {
  calculateDealerDiscountAmount,
  calculateEarnedPoints,
  calculateExpirablePoints,
  calculateExpiryDate,
  calculateMaxRedeemablePoints,
  calculatePointsExpiringSoon,
  calculateRedemptionDiscount,
  DEFAULT_REWARD_CONFIG,
} from "../lib/rewards";

// 1. Earned points (default 1 pt per ₹100)
assert.equal(calculateEarnedPoints(1000, DEFAULT_REWARD_CONFIG), 10);
assert.equal(calculateEarnedPoints(299, DEFAULT_REWARD_CONFIG), 2);
assert.equal(calculateEarnedPoints(100, DEFAULT_REWARD_CONFIG), 1);
assert.equal(
  calculateEarnedPoints(1000, { ...DEFAULT_REWARD_CONFIG, isEnabled: false }),
  0
);

// 2. Max redeemable & validation rules
const maxPts = calculateMaxRedeemablePoints(2000, 1000, DEFAULT_REWARD_CONFIG);
assert.equal(maxPts, 500); // 25% of ₹2000 = ₹500 = 500 pts

const tooFew = calculateRedemptionDiscount(20, 2000, 1000, DEFAULT_REWARD_CONFIG);
assert.equal(tooFew.valid, false);

const overCap = calculateRedemptionDiscount(600, 2000, 1000, DEFAULT_REWARD_CONFIG);
assert.equal(overCap.valid, false);

const validRedeem = calculateRedemptionDiscount(250, 2000, 1000, DEFAULT_REWARD_CONFIG);
assert.equal(validRedeem.valid, true);
assert.equal(validRedeem.discountRupees, 250);
assert.equal(validRedeem.finalPayableRupees, 1750);
// Points earned on payable portion excluding redeemed amount: ₹1750 -> 17 pts
assert.equal(
  calculateEarnedPoints(validRedeem.finalPayableRupees, DEFAULT_REWARD_CONFIG),
  17
);

// 3. Expiry date calculation
const jan1 = new Date("2026-01-01T00:00:00.000Z");
const exp = calculateExpiryDate(jan1, 12);
assert.ok(exp !== null);
assert.equal(exp.toISOString().slice(0, 10), "2027-01-01");
assert.equal(calculateExpiryDate(jan1, 0), null);

// 4. FIFO expiry & partial redemption netting
const ledger = [
  {
    id: "lot1",
    type: "EARN",
    points: 100,
    expiresAt: new Date("2026-03-01T00:00:00.000Z"),
    createdAt: new Date("2025-03-01T00:00:00.000Z"),
  },
  {
    id: "redeem1",
    type: "REDEEM",
    points: -40,
    expiresAt: null,
    createdAt: new Date("2025-06-01T00:00:00.000Z"),
  },
  {
    id: "lot2",
    type: "EARN",
    points: 80,
    expiresAt: new Date("2026-03-20T00:00:00.000Z"),
    createdAt: new Date("2025-03-20T00:00:00.000Z"),
  },
];

// As of 2026-03-05: lot1 (100 - 40 redeemed = 60 remaining) has expired; lot2 (80) expires in 15 days
const asOfMarch5 = new Date("2026-03-05T00:00:00.000Z");
const expResult = calculateExpirablePoints(ledger, asOfMarch5);
assert.equal(expResult.expirablePoints, 60);
assert.deepEqual(expResult.expiredLotIds, ["lot1"]);

const expiringSoon = calculatePointsExpiringSoon(ledger, asOfMarch5, 30);
assert.equal(expiringSoon, 80);

// Idempotency after EXPIRE ledger entry + expiredProcessed flag
const afterExpiryLedger = [
  { ...ledger[0], expiredProcessed: true },
  ledger[1],
  ledger[2],
  {
    id: "exp1",
    type: "EXPIRE",
    points: -60,
    expiresAt: null,
    createdAt: asOfMarch5,
  },
];
const recheck = calculateExpirablePoints(afterExpiryLedger, asOfMarch5);
assert.equal(recheck.expirablePoints, 0);

// 5. Dealer discount calculation
assert.equal(calculateDealerDiscountAmount(5000, 7.5), 375);
assert.equal(calculateDealerDiscountAmount(5000, 0), 0);

console.log("All reward calculation assertions passed!");
