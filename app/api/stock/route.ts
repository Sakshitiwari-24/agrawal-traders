import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from")?.trim() || "";
  const to = searchParams.get("to")?.trim() || "";

  const fromStart = from ? new Date(`${from}T00:00:00.000Z`) : null;
  const toEnd = to ? new Date(`${to}T23:59:59.999Z`) : null;

  const [products, movements] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      include: { category: true, brand: true, supplier: true },
      orderBy: { name: "asc" },
    }),
    prisma.stockMovement.findMany({
      where: { isCancelled: false },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const byProduct = new Map<string, typeof movements>();
  for (const m of movements) {
    const arr = byProduct.get(m.productId) ?? [];
    arr.push(m);
    byProduct.set(m.productId, arr);
  }

  const rows = products.map((p) => {
    const list = byProduct.get(p.id) ?? [];
    let openingStock = 0;
    let totalIn = 0;
    let totalOut = 0;
    let totalAdjust = 0;

    if (fromStart) {
      for (const m of list) {
        if (toEnd && m.createdAt > toEnd) continue;
        const qty = toNum(m.quantity);
        if (m.createdAt < fromStart) {
          openingStock += qty;
        } else if (m.type === "IN") {
          totalIn += qty;
        } else if (m.type === "OUT") {
          totalOut += Math.abs(qty);
        } else {
          totalAdjust += qty;
        }
      }
    } else {
      for (const m of list) {
        if (toEnd && m.createdAt > toEnd) continue;
        const qty = toNum(m.quantity);
        if (m.type === "IN" && /opening/i.test(m.reason ?? "")) {
          openingStock += qty;
        } else if (m.type === "IN") {
          totalIn += qty;
        } else if (m.type === "OUT") {
          totalOut += Math.abs(qty);
        } else {
          totalAdjust += qty;
        }
      }
    }

    const round2 = (n: number) => Math.round(n * 100) / 100;
    openingStock = round2(openingStock);
    totalIn = round2(totalIn);
    totalOut = round2(totalOut);
    totalAdjust = round2(totalAdjust);
    const remainingStock = round2(
      openingStock + totalIn - totalOut + totalAdjust
    );

    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      unit: p.unit,
      purchasePrice: toNum(p.purchasePrice),
      sellingPrice: toNum(p.sellingPrice),
      minStockLevel: toNum(p.minStockLevel),
      categoryId: p.categoryId,
      brandId: p.brandId,
      supplierId: p.supplierId,
      category: p.category,
      brand: p.brand,
      supplier: p.supplier,
      openingStock,
      totalIn,
      totalOut,
      totalAdjust,
      remainingStock,
    };
  });

  return NextResponse.json({ rows });
}
