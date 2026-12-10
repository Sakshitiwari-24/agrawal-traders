export interface RewardProgramConfig {
  isEnabled: boolean;
  pointsPerRupee: number;        // e.g. 0.01 = 1 pt per ₹100
  pointValueInRupees: number;    // e.g. 1 = ₹1 per point
  minPointsToRedeem: number;     // e.g. 50
  maxRedeemPercentPerBill: number; // e.g. 25 (%)
  expiryMonths: number;          // e.g. 12 months (0 = never expire)
}

export const DEFAULT_REWARD_CONFIG: RewardProgramConfig = {
  isEnabled: true,
  pointsPerRupee: 0.01,
  pointValueInRupees: 1,
  minPointsToRedeem: 50,
  maxRedeemPercentPerBill: 25,
  expiryMonths: 12,
};

export interface LedgerEntryForExpiry {
  id: string;
  type: string;
  points: number;
  expiresAt: Date | string | null;
  expiredProcessed?: boolean;
  createdAt: Date | string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes points earned on an eligible purchase amount (excluding redeemed portion).
 * Uses small epsilon before floor so exact ₹100 * 0.01 never drops to 0.9999999 -> 0.
 */
export function calculateEarnedPoints(
  eligibleAmountRupees: number,
  config: RewardProgramConfig
): number {
  if (!config.isEnabled) return 0;
  const amt = Math.max(0, Number(eligibleAmountRupees) || 0);
  const rate = Math.max(0, Number(config.pointsPerRupee) || 0);
  if (amt <= 0 || rate <= 0) return 0;
  return Math.floor(amt * rate + 1e-6);
}

/**
 * Maximum integer points allowed to be redeemed on a single bill.
 */
export function calculateMaxRedeemablePoints(
  billTotalRupees: number,
  customerBalance: number,
  config: RewardProgramConfig
): number {
  if (!config.isEnabled) return 0;
  const total = Math.max(0, Number(billTotalRupees) || 0);
  const balance = Math.max(0, Math.floor(Number(customerBalance) || 0));
  const valPerPt = Math.max(0.01, Number(config.pointValueInRupees) || 1);
  const maxPct = Math.min(100, Math.max(0, Number(config.maxRedeemPercentPerBill) || 0));
  const minPts = Math.max(0, Math.floor(Number(config.minPointsToRedeem) || 0));

  if (total <= 0 || balance < minPts || maxPct <= 0) return 0;

  const maxDiscountRupees = round2((total * maxPct) / 100);
  const maxPtsByPercent = Math.floor(maxDiscountRupees / valPerPt + 1e-6);
  const allowed = Math.min(balance, maxPtsByPercent);
  return allowed >= minPts ? allowed : 0;
}

/**
 * Validates and computes points redemption & rupee discount on a bill.
 */
export function calculateRedemptionDiscount(
  requestedPoints: number,
  billTotalRupees: number,
  customerBalance: number,
  config: RewardProgramConfig
): {
  valid: boolean;
  error?: string;
  pointsRedeemed: number;
  discountRupees: number;
  finalPayableRupees: number;
} {
  const req = Math.floor(Number(requestedPoints) || 0);
  const total = round2(Math.max(0, Number(billTotalRupees) || 0));

  if (req <= 0) {
    return {
      valid: true,
      pointsRedeemed: 0,
      discountRupees: 0,
      finalPayableRupees: total,
    };
  }

  if (!config.isEnabled) {
    return {
      valid: false,
      error: "Rewards program is currently turned off.",
      pointsRedeemed: 0,
      discountRupees: 0,
      finalPayableRupees: total,
    };
  }

  const minPts = Math.max(0, Math.floor(Number(config.minPointsToRedeem) || 0));
  if (req < minPts) {
    return {
      valid: false,
      error: `Minimum ${minPts} points required to redeem.`,
      pointsRedeemed: 0,
      discountRupees: 0,
      finalPayableRupees: total,
    };
  }

  const balance = Math.max(0, Math.floor(Number(customerBalance) || 0));
  if (req > balance) {
    return {
      valid: false,
      error: `Requested ${req} pts exceeds available balance (${balance} pts).`,
      pointsRedeemed: 0,
      discountRupees: 0,
      finalPayableRupees: total,
    };
  }

  const maxAllowed = calculateMaxRedeemablePoints(total, balance, config);
  if (req > maxAllowed) {
    return {
      valid: false,
      error: `Maximum ${maxAllowed} points allowed on this bill (${config.maxRedeemPercentPerBill}% cap).`,
      pointsRedeemed: 0,
      discountRupees: 0,
      finalPayableRupees: total,
    };
  }

  const valPerPt = Math.max(0.01, Number(config.pointValueInRupees) || 1);
  const discountRupees = Math.min(total, round2(req * valPerPt));
  const finalPayableRupees = round2(Math.max(0, total - discountRupees));

  return {
    valid: true,
    pointsRedeemed: req,
    discountRupees,
    finalPayableRupees,
  };
}

/**
 * Returns the expiry timestamp for newly earned points, or null if expiryMonths <= 0.
 */
export function calculateExpiryDate(fromDate: Date, expiryMonths: number): Date | null {
  const months = Math.floor(Number(expiryMonths) || 0);
  if (months <= 0) return null;
  const d = new Date(fromDate);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * Computes FIFO remaining unconsumed positive lots from a customer's ledger.
 */
function buildFifoLots(entries: LedgerEntryForExpiry[]) {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const lots: {
    id: string;
    remaining: number;
    expiresAt: Date | null;
    expiredProcessed: boolean;
  }[] = [];

  for (const row of sorted) {
    if (row.points > 0) {
      lots.push({
        id: row.id,
        remaining: row.points,
        expiresAt: row.expiresAt ? new Date(row.expiresAt) : null,
        expiredProcessed: Boolean(row.expiredProcessed),
      });
    } else if (row.points < 0) {
      let toConsume = Math.abs(row.points);
      for (const lot of lots) {
        if (toConsume <= 0) break;
        if (lot.remaining <= 0) continue;
        const used = Math.min(lot.remaining, toConsume);
        lot.remaining -= used;
        toConsume -= used;
      }
    }
  }

  return lots;
}

/**
 * Determines how many points have expired as of `asOf` (FIFO, idempotent with expiredProcessed).
 */
export function calculateExpirablePoints(
  entries: LedgerEntryForExpiry[],
  asOf: Date = new Date()
): { expirablePoints: number; expiredLotIds: string[] } {
  const lots = buildFifoLots(entries);
  let expirablePoints = 0;
  const expiredLotIds: string[] = [];

  for (const lot of lots) {
    if (
      lot.remaining > 0 &&
      !lot.expiredProcessed &&
      lot.expiresAt &&
      lot.expiresAt <= asOf
    ) {
      expirablePoints += lot.remaining;
      expiredLotIds.push(lot.id);
    }
  }

  return { expirablePoints, expiredLotIds };
}

/**
 * Computes points expiring within the next `withinDays` (after `asOf`).
 */
export function calculatePointsExpiringSoon(
  entries: LedgerEntryForExpiry[],
  asOf: Date = new Date(),
  withinDays = 30
): number {
  const cutoff = new Date(asOf.getTime() + withinDays * 86_400_000);
  const lots = buildFifoLots(entries);
  let soon = 0;

  for (const lot of lots) {
    if (
      lot.remaining > 0 &&
      !lot.expiredProcessed &&
      lot.expiresAt &&
      lot.expiresAt > asOf &&
      lot.expiresAt <= cutoff
    ) {
      soon += lot.remaining;
    }
  }

  return soon;
}

/**
 * Computes dealer discount rupee amount from a taxable/subtotal base.
 */
export function calculateDealerDiscountAmount(
  baseAmount: number,
  dealerDiscountPercent: number
): number {
  const base = Math.max(0, Number(baseAmount) || 0);
  const pct = Math.min(100, Math.max(0, Number(dealerDiscountPercent) || 0));
  if (base <= 0 || pct <= 0) return 0;
  return round2((base * pct) / 100);
}
