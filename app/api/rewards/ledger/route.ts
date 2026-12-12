import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  getCustomerPointsExpiringSoon,
  getCustomerRewardSummary,
  getLockedRedemptionPoints,
} from "@/lib/rewards-server";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type")?.toUpperCase() || "";
  const customerId = searchParams.get("customerId")?.trim() || "";
  const summaryCustomerId = searchParams.get("summaryCustomerId")?.trim() || "";
  const q = searchParams.get("q")?.trim() || "";

  if (summaryCustomerId) {
    const summary = await getCustomerRewardSummary(summaryCustomerId);
    if (!summary) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json({ summary: serializeDecimals(summary) });
  }

  const where: Record<string, unknown> = {};
  if (["EARN", "REDEEM", "ADJUST", "EXPIRE"].includes(typeParam)) {
    where.type = typeParam;
  }
  if (customerId) {
    where.customerId = customerId;
  }
  if (q) {
    where.customer = {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { id: { contains: q, mode: "insensitive" } },
      ],
    };
  }

  const customerWhere: Record<string, unknown> = { category: "REGULAR" };
  if (q) {
    customerWhere.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { id: { contains: q, mode: "insensitive" } },
    ];
  }

  const [transactions, regularCustomers] = await Promise.all([
    prisma.rewardTransaction.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        receipt: { select: { id: true, billNumber: true } },
        sale: { select: { id: true, invoiceNumber: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 250,
    }),
    prisma.customer.findMany({
      where: customerWhere,
      include: {
        rewardAccount: true,
        _count: { select: { purchaseReceipts: true, sales: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const customersWithExpiry = await Promise.all(
    regularCustomers.map(async (c) => {
      const [expiringSoon, lockedPoints] = await Promise.all([
        getCustomerPointsExpiringSoon(c.id, 30),
        getLockedRedemptionPoints(prisma, c.id),
      ]);
      return {
        ...c,
        expiringSoon,
        lockedPoints,
      };
    })
  );

  return NextResponse.json({
    transactions: serializeDecimals(transactions),
    customers: serializeDecimals(customersWithExpiry),
  });
}
