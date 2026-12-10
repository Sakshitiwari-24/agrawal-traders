import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  getCustomerPointsExpiringSoon,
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

  const [account, expiringSoon, settings, transactions, receipts] =
    await Promise.all([
      recomputeRewardAccount(prisma, customer.id),
      getCustomerPointsExpiringSoon(customer.id, 30),
      getOrCreateRewardSettings(),
      prisma.rewardTransaction.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.purchaseReceipt.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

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
    account,
    expiringSoon,
    settings,
    transactions: serializeDecimals(transactions),
    receipts: serializeDecimals(receipts),
    notifications: serializeDecimals(notifications),
  });
}
