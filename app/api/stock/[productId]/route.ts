import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { productId } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { category: true, brand: true, supplier: true },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const rawMovements = await prisma.stockMovement.findMany({
    where: { productId },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { name: true, email: true } },
    },
  });

  let running = 0;
  const withBalance = rawMovements.map((m) => {
    if (!m.isCancelled) {
      running = Math.round((running + toNum(m.quantity)) * 100) / 100;
    }
    return {
      ...m,
      quantity: toNum(m.quantity),
      balanceAfter: running,
    };
  });

  return NextResponse.json({
    product: serializeDecimals(product),
    currentStock: running,
    movements: withBalance.reverse(),
  });
}
