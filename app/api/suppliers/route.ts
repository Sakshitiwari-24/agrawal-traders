import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const suppliers = await prisma.supplier.findMany({
    include: {
      purchases: {
        orderBy: { purchaseDate: "desc" },
        take: 5,
        include: {
          items: {
            include: {
              product: { select: { name: true, unit: true } },
            },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ suppliers: serializeDecimals(suppliers) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const supplier = await prisma.supplier.create({
    data: {
      name: body.name,
      phone: body.phone,
      gstin: body.gstin || null,
      address: body.address || null,
    },
  });
  return NextResponse.json({ supplier: serializeDecimals(supplier) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const qty = Number(body.quantity);
  const unitCost = Number(body.unitCost);
  const paid = Number(body.paidAmount) || 0;
  const total = Math.round(qty * unitCost * 100) / 100;
  const due = Math.max(0, total - paid);

  const purchase = await prisma.$transaction(async (tx) => {
    const created = await tx.purchase.create({
      data: {
        supplierId: body.supplierId,
        billNumber: body.billNumber || null,
        totalAmount: total,
        paidAmount: paid,
        items: {
          create: [
            {
              productId: body.productId,
              quantity: qty,
              unitCost,
              lineTotal: total,
            },
          ],
        },
      },
    });

    await tx.product.update({
      where: { id: body.productId },
      data: { purchasePrice: unitCost },
    });

    await tx.stockMovement.create({
      data: {
        productId: body.productId,
        type: "IN",
        quantity: qty,
        reason: "Supplier Purchase",
        reference: body.billNumber || created.id,
        userId: session.user.id,
      },
    });

    if (due > 0) {
      await tx.supplier.update({
        where: { id: body.supplierId },
        data: { payableBalance: { increment: due } },
      });
    }

    return created;
  });

  return NextResponse.json({ purchase: serializeDecimals(purchase) });
}
