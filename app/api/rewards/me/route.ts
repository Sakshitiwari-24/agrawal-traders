import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  getCustomerPointsExpiringSoon,
  getLockedRedemptionPoints,
  getOrCreateRewardSettings,
  recomputeRewardAccount,
  resolveCustomerForUser,
} from "@/lib/rewards-server";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const customer = await resolveCustomerForUser(session.user);
  if (!customer || customer.category !== "REGULAR") {
    return NextResponse.json(
      { error: "Rewards portal is available for REGULAR customers only." },
      { status: 403 }
    );
  }

  const [account, lockedPoints, expiringSoon, settings, transactions, receipts, redemptions, redeemedAgg] =
    await Promise.all([
      recomputeRewardAccount(prisma, customer.id),
      getLockedRedemptionPoints(prisma, customer.id),
      getCustomerPointsExpiringSoon(customer.id, 30),
      getOrCreateRewardSettings(),
      prisma.rewardTransaction.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.purchaseReceipt.findMany({
        where: { customerId: customer.id, status: { not: "WITHDRAWN" } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.rewardRedemption.findMany({
        where: { customerId: customer.id },
        include: {
          fulfilledInvoice: { select: { id: true, invoiceNumber: true } },
        },
        orderBy: { requestedAt: "desc" },
        take: 50,
      }),
      prisma.rewardTransaction.aggregate({
        where: { customerId: customer.id, type: "REDEEM" },
        _sum: { points: true },
      }),
    ]);

  const redeemedTotal = Math.abs(redeemedAgg._sum.points ?? 0);

  // Recent reviewed receipt updates (approved or rejected within last 14 days)
  const fourteenDaysAgo = new Date(Date.now() - 14 * 86_400_000);
  const notifications = receipts
    .filter(
      (r) =>
        (r.status === "APPROVED" || r.status === "REJECTED") &&
        r.reviewedAt &&
        r.reviewedAt >= fourteenDaysAgo
    )
    .slice(0, 5);

  return NextResponse.json({
    customer: serializeDecimals({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      category: customer.category,
    }),
    account: {
      ...account,
      lockedPoints,
      availablePoints: Math.max(0, account.pointsBalance - lockedPoints),
      redeemedTotal,
    },
    expiringSoon,
    settings,
    transactions: serializeDecimals(transactions),
    receipts: serializeDecimals(receipts),
    redemptions: serializeDecimals(redemptions),
    notifications: serializeDecimals(notifications),
  });
}
