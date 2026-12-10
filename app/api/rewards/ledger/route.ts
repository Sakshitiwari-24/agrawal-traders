import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { getCustomerPointsExpiringSoon } from "@/lib/rewards-server";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type")?.toUpperCase() || "";
  const customerId = searchParams.get("customerId")?.trim() || "";

  const where: Record<string, unknown> = {};
  if (["EARN", "REDEEM", "ADJUST", "EXPIRE"].includes(typeParam)) {
    where.type = typeParam;
  }
  if (customerId) {
    where.customerId = customerId;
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
      where: { category: "REGULAR" },
      include: {
        rewardAccount: true,
        _count: { select: { purchaseReceipts: true, sales: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const customersWithExpiry = await Promise.all(
    regularCustomers.map(async (c) => ({
      ...c,
      expiringSoon: await getCustomerPointsExpiringSoon(c.id, 30),
    }))
  );

  return NextResponse.json({
    transactions: serializeDecimals(transactions),
    customers: serializeDecimals(customersWithExpiry),
  });
}
