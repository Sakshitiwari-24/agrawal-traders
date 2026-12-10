import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const [
    shopSettings,
    categories,
    brands,
    suppliers,
    products,
    stockMovements,
    customers,
    customerPayments,
    purchases,
    sales,
    quoteRequests,
  ] = await Promise.all([
    prisma.shopSetting.findMany(),
    prisma.category.findMany(),
    prisma.brand.findMany(),
    prisma.supplier.findMany(),
    prisma.product.findMany(),
    prisma.stockMovement.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.customer.findMany(),
    prisma.customerPayment.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.purchase.findMany({
      include: { items: true },
      orderBy: { purchaseDate: "desc" },
    }),
    prisma.sale.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.quoteRequest.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const payload = serializeDecimals({
    exportedAt: new Date().toISOString(),
    shopSettings,
    categories,
    brands,
    suppliers,
    products,
    stockMovements,
    customers,
    customerPayments,
    purchases,
    sales,
    quoteRequests,
  });

  const dateStr = new Date().toISOString().slice(0, 10);

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="agrawal-traders-backup-${dateStr}.json"`,
    },
  });
}
