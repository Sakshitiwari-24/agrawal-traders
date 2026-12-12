import crypto from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { logAudit } from "@/lib/audit";
import { toNum } from "@/lib/decimal";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import {
  calculateExpirablePoints,
  calculatePointsExpiringSoon,
  type RewardProgramConfig,
} from "@/lib/rewards";

type DbClient = Prisma.TransactionClient | typeof prisma;

const RECEIPTS_ROOT = path.join(process.cwd(), "private_uploads", "receipts");
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export async function getOrCreateRewardSettings(
  db: DbClient = prisma
): Promise<RewardProgramConfig> {
  const row = await db.rewardSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  return {
    isEnabled: row.isEnabled,
    pointsPerRupee: toNum(row.pointsPerRupee, 0.01),
    pointValueInRupees: toNum(row.pointValueInRupees, 1),
    minPointsToRedeem: row.minPointsToRedeem,
    maxRedeemPercentPerBill: toNum(row.maxRedeemPercentPerBill, 25),
    expiryMonths: row.expiryMonths,
  };
}

/**
 * Recomputes RewardAccount strictly from RewardTransaction ledger rows.
 * Never allows direct manual editing of pointsBalance.
 */
export async function recomputeRewardAccount(
  db: DbClient,
  customerId: string
): Promise<{ pointsBalance: number; lifetimePoints: number }> {
  const [balanceAgg, earnedAgg] = await Promise.all([
    db.rewardTransaction.aggregate({
      where: { customerId },
      _sum: { points: true },
    }),
    db.rewardTransaction.aggregate({
      where: { customerId, points: { gt: 0 }, type: { in: ["EARN", "ADJUST"] } },
      _sum: { points: true },
    }),
  ]);

  const pointsBalance = Math.max(0, balanceAgg._sum.points ?? 0);
  const lifetimePoints = Math.max(0, earnedAgg._sum.points ?? 0);

  await db.rewardAccount.upsert({
    where: { customerId },
    update: { pointsBalance, lifetimePoints },
    create: { customerId, pointsBalance, lifetimePoints },
  });

  return { pointsBalance, lifetimePoints };
}

export async function getLockedRedemptionPoints(
  db: DbClient,
  customerId: string
): Promise<number> {
  const agg = await db.rewardRedemption.aggregate({
    where: {
      customerId,
      status: { in: ["PENDING", "APPROVED"] },
    },
    _sum: { points: true },
  });
  return Math.max(0, agg._sum.points ?? 0);
}

export async function getCustomerRewardSummary(customerId: string) {
  const [customer, account, lockedPoints, expiringSoon, ledger, recentRedemptions] =
    await Promise.all([
      prisma.customer.findUnique({
        where: { id: customerId },
        select: { id: true, name: true, phone: true, category: true },
      }),
      recomputeRewardAccount(prisma, customerId),
      getLockedRedemptionPoints(prisma, customerId),
      getCustomerPointsExpiringSoon(customerId, 30),
      prisma.rewardTransaction.findMany({
        where: { customerId },
        include: {
          receipt: { select: { id: true, billNumber: true } },
          sale: { select: { id: true, invoiceNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.rewardRedemption.findMany({
        where: { customerId },
        orderBy: { requestedAt: "desc" },
        take: 10,
      }),
    ]);

  if (!customer) return null;

  const [earnedAgg, redeemedAgg, expiredAgg] = await Promise.all([
    prisma.rewardTransaction.aggregate({
      where: { customerId, points: { gt: 0 }, type: { in: ["EARN", "ADJUST"] } },
      _sum: { points: true },
    }),
    prisma.rewardTransaction.aggregate({
      where: { customerId, type: "REDEEM" },
      _sum: { points: true },
    }),
    prisma.rewardTransaction.aggregate({
      where: { customerId, type: "EXPIRE" },
      _sum: { points: true },
    }),
  ]);

  const balance = account.pointsBalance;
  const availableBalance = Math.max(0, balance - lockedPoints);

  return {
    customer,
    balance,
    lockedPoints,
    availableBalance,
    lifetimePoints: account.lifetimePoints,
    earnedTotal: Math.max(0, earnedAgg._sum.points ?? 0),
    redeemedTotal: Math.abs(redeemedAgg._sum.points ?? 0),
    expiredTotal: Math.abs(expiredAgg._sum.points ?? 0),
    expiringSoon,
    recentLedger: ledger,
    recentRedemptions,
  };
}

export async function recordRewardTransaction(
  db: DbClient,
  input: {
    customerId: string;
    type: "EARN" | "REDEEM" | "ADJUST" | "EXPIRE";
    points: number;
    reason: string;
    relatedReceiptId?: string | null;
    relatedSaleId?: string | null;
    relatedRedemptionId?: string | null;
    expiresAt?: Date | null;
    createdById?: string | null;
    createdByName?: string | null;
  }
) {
  const txRow = await db.rewardTransaction.create({
    data: {
      customerId: input.customerId,
      type: input.type,
      points: Math.trunc(input.points),
      reason: input.reason,
      relatedReceiptId: input.relatedReceiptId ?? null,
      relatedSaleId: input.relatedSaleId ?? null,
      relatedRedemptionId: input.relatedRedemptionId ?? null,
      expiresAt: input.expiresAt ?? null,
      createdById: input.createdById ?? null,
      createdByName: input.createdByName ?? null,
    },
  });

  const account = await recomputeRewardAccount(db, input.customerId);
  return { transaction: txRow, account };
}

export async function getCustomerPointsExpiringSoon(
  customerId: string,
  withinDays = 30
): Promise<number> {
  const rows = await prisma.rewardTransaction.findMany({
    where: { customerId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      points: true,
      expiresAt: true,
      expiredProcessed: true,
      createdAt: true,
    },
  });
  return calculatePointsExpiringSoon(rows, new Date(), withinDays);
}

/**
 * Resolves the Customer record linked to a logged-in CUSTOMER user.
 */
export async function resolveCustomerForUser(user: {
  id?: string | null;
  email?: string | null;
}) {
  if (!user.id && !user.email) return null;
  const byUserId = user.id
    ? await prisma.customer.findFirst({ where: { userId: user.id } })
    : null;
  if (byUserId) return byUserId;

  if (user.email) {
    return prisma.customer.findFirst({ where: { email: user.email } });
  }
  return null;
}

function detectMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return "application/pdf";
  }
  return null;
}

export async function validateAndSaveReceiptFile(file: File): Promise<{
  filePath: string;
  fileMimeType: string;
  fileHash: string;
}> {
  if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
    throw new Error("File size must be between 1 byte and 5 MB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || !ALLOWED_MIME.has(detectedMime)) {
    throw new Error("Only valid JPG, PNG, WEBP, or PDF files are allowed.");
  }
  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    file.type !== "image/jpg" &&
    file.type !== detectedMime
  ) {
    throw new Error("File content does not match its declared JPG/PNG/WEBP/PDF type.");
  }

  const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const ext =
    detectedMime === "image/png"
      ? ".png"
      : detectedMime === "image/webp"
      ? ".webp"
      : detectedMime === "application/pdf"
      ? ".pdf"
      : ".jpg";

  const filename = `${crypto.randomUUID()}${ext}`;
  await mkdir(RECEIPTS_ROOT, { recursive: true });
  const absPath = path.join(RECEIPTS_ROOT, filename);
  await writeFile(absPath, buffer);

  return {
    filePath: filename,
    fileMimeType: detectedMime,
    fileHash,
  };
}

export async function deleteReceiptFileSafe(storedRelativeName: string | null | undefined) {
  if (!storedRelativeName) return;
  try {
    const absPath = resolveSafeReceiptAbsPath(storedRelativeName);
    await unlink(absPath);
  } catch {
    // Ignore if already removed
  }
}

export function resolveSafeReceiptAbsPath(storedRelativeName: string): string {
  const cleanName = path.basename(storedRelativeName);
  return path.join(RECEIPTS_ROOT, cleanName);
}

export async function checkReceiptDuplicate(
  customerId: string,
  billNumber: string,
  claimedAmount: number,
  fileHash: string,
  excludeReceiptId?: string
): Promise<string | null> {
  const hashHit = await prisma.purchaseReceipt.findFirst({
    where: {
      fileHash,
      status: { in: ["PENDING", "APPROVED"] },
      ...(excludeReceiptId ? { id: { not: excludeReceiptId } } : {}),
    },
    select: { id: true, billNumber: true },
  });
  if (hashHit) {
    return `Duplicate receipt image detected (already uploaded under bill #${hashHit.billNumber}).`;
  }

  const cleanBill = billNumber.trim();
  const sameBillHit = await prisma.purchaseReceipt.findFirst({
    where: {
      customerId,
      billNumber: { equals: cleanBill, mode: "insensitive" },
      claimedAmount: {
        gte: Math.max(0, claimedAmount - 0.01),
        lte: claimedAmount + 0.01,
      },
      status: { in: ["PENDING", "APPROVED"] },
      ...(excludeReceiptId ? { id: { not: excludeReceiptId } } : {}),
    },
    select: { id: true, status: true },
  });

  if (sameBillHit) {
    return `A ${sameBillHit.status.toLowerCase()} receipt for bill #${cleanBill} and this amount already exists for this customer.`;
  }

  return null;
}

/**
 * Daily job: expires old EARN/positive-ADJUST lots across all REGULAR customers.
 */
export async function runDailyPointExpiry(
  asOf: Date = new Date(),
  actor?: { userId?: string | null; userName?: string | null }
): Promise<{ customersProcessed: number; totalPointsExpired: number }> {
  const settings = await getOrCreateRewardSettings();
  if (settings.expiryMonths <= 0) {
    return { customersProcessed: 0, totalPointsExpired: 0 };
  }

  const regularCustomers = await prisma.customer.findMany({
    where: { category: "REGULAR" },
    select: { id: true, name: true },
  });

  let customersProcessed = 0;
  let totalPointsExpired = 0;

  for (const cust of regularCustomers) {
    const ledger = await prisma.rewardTransaction.findMany({
      where: { customerId: cust.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        type: true,
        points: true,
        expiresAt: true,
        expiredProcessed: true,
        createdAt: true,
      },
    });

    const { expirablePoints, expiredLotIds } = calculateExpirablePoints(ledger, asOf);
    if (expirablePoints <= 0 || expiredLotIds.length === 0) continue;

    const [account, lockedPoints] = await Promise.all([
      recomputeRewardAccount(prisma, cust.id),
      getLockedRedemptionPoints(prisma, cust.id),
    ]);
    const safeExpire = Math.min(
      expirablePoints,
      Math.max(0, account.pointsBalance - lockedPoints)
    );
    if (safeExpire <= 0) continue;

    await prisma.$transaction(async (tx) => {
      await tx.rewardTransaction.updateMany({
        where: { id: { in: expiredLotIds } },
        data: { expiredProcessed: true },
      });

      await recordRewardTransaction(tx, {
        customerId: cust.id,
        type: "EXPIRE",
        points: -safeExpire,
        reason: `Automatic point expiry (${settings.expiryMonths}-month policy)`,
        createdById: actor?.userId ?? null,
        createdByName: actor?.userName ?? "System Expiry Job",
      });
    });

    customersProcessed += 1;
    totalPointsExpired += safeExpire;
  }

  if (totalPointsExpired > 0) {
    await logAudit({
      userId: actor?.userId ?? null,
      userName: actor?.userName ?? "System Expiry Job",
      action: "REWARD_POINTS_EXPIRE",
      entity: "RewardTransaction",
      details: `Expired ${totalPointsExpired} points across ${customersProcessed} customer(s)`,
    });
  }

  logger.info("rewards.expiry_run", "Completed daily reward point expiry check", {
    customersProcessed,
    totalPointsExpired,
  });

  return { customersProcessed, totalPointsExpired };
}
