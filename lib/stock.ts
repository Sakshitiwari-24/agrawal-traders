import { prisma } from "@/lib/prisma";
import { toNum } from "@/lib/decimal";

/**
 * Computes current stock per product exclusively from active StockMovement records.
 */
export async function getStockMap(productIds?: string[]): Promise<Record<string, number>> {
  const grouped = await prisma.stockMovement.groupBy({
    by: ["productId"],
    where: {
      isCancelled: false,
      ...(productIds ? { productId: { in: productIds } } : {}),
    },
    _sum: { quantity: true },
  });

  const map: Record<string, number> = {};
  for (const row of grouped) {
    map[row.productId] = Math.round(toNum(row._sum.quantity) * 100) / 100;
  }
  return map;
}

export async function getProductStock(productId: string): Promise<number> {
  const res = await prisma.stockMovement.aggregate({
    where: { productId, isCancelled: false },
    _sum: { quantity: true },
  });
  return Math.round(toNum(res._sum.quantity) * 100) / 100;
}
