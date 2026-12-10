import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { getProductStock } from "@/lib/stock";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const isStaff =
    session?.user?.role === "ADMIN" || session?.user?.role === "CASHIER";
  const { id } = await context.params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: { category: true, brand: true, supplier: isStaff },
  });

  if (!product || (!product.isActive && !isStaff)) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const stockQty = await getProductStock(product.id);

  if (!isStaff) {
    return NextResponse.json({
      product: serializeDecimals({
        id: product.id,
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        hsnCode: product.hsnCode,
        unit: product.unit,
        sellingPrice: product.sellingPrice,
        gstPercent: product.gstPercent,
        imageUrl: product.imageUrl,
        description: product.description,
        categoryId: product.categoryId,
        brandId: product.brandId,
        category: product.category,
        brand: product.brand,
        inStock: stockQty > 0,
      }),
    });
  }

  return NextResponse.json({
    product: serializeDecimals({ ...product, stockQty }),
  });
}
