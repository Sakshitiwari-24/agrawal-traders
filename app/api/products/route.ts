import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { getProductStock, getStockMap } from "@/lib/stock";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const isStaff =
    session?.user?.role === "ADMIN" || session?.user?.role === "CASHIER";
  const { searchParams } = new URL(request.url);
  const includeInactive =
    isStaff && searchParams.get("includeInactive") === "true";

  const [products, stockMap] = await Promise.all([
    prisma.product.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: { category: true, brand: true, supplier: isStaff },
      orderBy: { name: "asc" },
    }),
    getStockMap(),
  ]);

  if (!isStaff) {
    const publicProducts = products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      hsnCode: p.hsnCode,
      unit: p.unit,
      sellingPrice: p.sellingPrice,
      gstPercent: p.gstPercent,
      imageUrl: p.imageUrl,
      description: p.description,
      isActive: p.isActive,
      categoryId: p.categoryId,
      brandId: p.brandId,
      category: p.category,
      brand: p.brand,
      inStock: (stockMap[p.id] ?? 0) > 0,
    }));
    return NextResponse.json({ products: serializeDecimals(publicProducts) });
  }

  const enriched = products.map((p) => ({
    ...p,
    stockQty: stockMap[p.id] ?? 0,
  }));

  return NextResponse.json({ products: serializeDecimals(enriched) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const slug = `${String(body.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;
  const openingQty = Number(body.stockQty) || 0;

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: body.name,
        slug,
        sku: body.sku,
        barcode: body.barcode || null,
        hsnCode: body.hsnCode || "3917",
        unit: body.unit || "pcs",
        purchasePrice: Number(body.purchasePrice) || 0,
        sellingPrice: Number(body.sellingPrice) || 0,
        gstPercent: Number(body.gstPercent) || 18,
        minStockLevel: Number(body.minStockLevel) || 5,
        imageUrl: body.imageUrl || null,
        description: body.description || null,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        categoryId: body.categoryId,
        brandId: body.brandId || null,
        supplierId: body.supplierId || null,
      },
      include: { category: true, brand: true, supplier: true },
    });

    if (openingQty !== 0) {
      await tx.stockMovement.create({
        data: {
          productId: created.id,
          type: "IN",
          quantity: openingQty,
          reason: "Opening stock",
          reference: "MANUAL-CREATE",
          userId: session.user.id,
        },
      });
    }
    return { ...created, stockQty: openingQty };
  });

  return NextResponse.json({ product: serializeDecimals(product) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  if (body.action === "adjust_stock") {
    const qty = Number(body.qty);
    const type = String(body.type || "ADJUST");
    const reason = String(body.reason || "Manual adjustment");
    const delta = type === "OUT" ? -Math.abs(qty) : type === "IN" ? Math.abs(qty) : qty;

    await prisma.stockMovement.create({
      data: {
        productId: body.id,
        type,
        quantity: delta,
        reason,
        reference: "MANUAL-ADJ",
        userId: session.user.id,
      },
    });

    const newStock = await getProductStock(body.id);
    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "STOCK_ADJUST",
      entity: "Product",
      entityId: body.id,
      details: `${type} (${delta}) -> new stock ${newStock}. Reason: ${reason}`,
    });
    return NextResponse.json({ ok: true, stockQty: newStock });
  }

  if (body.action === "toggle_active") {
    const updated = await prisma.product.update({
      where: { id: body.id },
      data: { isActive: Boolean(body.isActive) },
      include: { category: true, brand: true, supplier: true },
    });
    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "PRODUCT_UPDATE",
      entity: "Product",
      entityId: updated.id,
      details: `${updated.name} (${updated.sku}) set ${
        updated.isActive ? "ACTIVE" : "INACTIVE"
      }`,
    });
    return NextResponse.json({ product: serializeDecimals(updated) });
  }

  const updated = await prisma.product.update({
    where: { id: body.id },
    data: {
      name: body.name,
      sku: body.sku,
      barcode: body.barcode || null,
      hsnCode: body.hsnCode || "3917",
      unit: body.unit || "pcs",
      purchasePrice: Number(body.purchasePrice) || 0,
      sellingPrice: Number(body.sellingPrice) || 0,
      gstPercent: Number(body.gstPercent) || 18,
      minStockLevel: Number(body.minStockLevel) || 5,
      ...(body.imageUrl !== undefined
        ? { imageUrl: body.imageUrl || null }
        : {}),
      ...(body.description !== undefined
        ? { description: body.description || null }
        : {}),
      ...(body.isActive !== undefined
        ? { isActive: Boolean(body.isActive) }
        : {}),
      categoryId: body.categoryId,
      brandId: body.brandId || null,
      supplierId: body.supplierId || null,
    },
    include: { category: true, brand: true, supplier: true },
  });

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "PRODUCT_UPDATE",
    entity: "Product",
    entityId: updated.id,
    details: `${updated.name} (${updated.sku}) — Buy ₹${updated.purchasePrice}, Sell ₹${updated.sellingPrice}`,
  });

  return NextResponse.json({ product: serializeDecimals(updated) });
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  let archived = false;
  let targetName = id;
  try {
    const deleted = await prisma.product.delete({ where: { id } });
    targetName = `${deleted.name} (${deleted.sku})`;
  } catch {
    const updated = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    archived = true;
    targetName = `${updated.name} (${updated.sku})`;
  }

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "PRODUCT_DELETE",
    entity: "Product",
    entityId: id,
    details: archived
      ? `Archived (linked to history): ${targetName}`
      : `Deleted ${targetName}`,
  });
  return NextResponse.json({ ok: true, archived });
}
