import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  getCustomerPointsExpiringSoon,
  getOrCreateRewardSettings,
} from "@/lib/rewards-server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      rewardAccount: true,
      user: { select: { id: true, email: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 50 },
      sales: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { items: true },
      },
      purchaseReceipts: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
      rewardTransactions: {
        orderBy: { createdAt: "desc" },
        take: 100,
      },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const [expiringSoon, rewardSettings] = await Promise.all([
    customer.category === "REGULAR"
      ? getCustomerPointsExpiringSoon(customer.id, 30)
      : Promise.resolve(0),
    getOrCreateRewardSettings(),
  ]);

  return NextResponse.json({
    customer: serializeDecimals(customer),
    expiringSoon,
    rewardSettings,
  });
}
