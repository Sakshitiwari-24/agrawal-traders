import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const where =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const quotes = await prisma.quoteRequest.findMany({
    where,
    include: { user: { select: { name: true, phone: true } }, items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ quotes: serializeDecimals(quotes) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: "No items selected" }, { status: 400 });
  }

  const quote = await prisma.quoteRequest.create({
    data: {
      quoteNumber: `QT-${Date.now().toString().slice(-6)}`,
      userId: session.user.id,
      notes: body.notes || null,
      items: {
        create: items.map((i: { productId: string; productName: string; unit: string; quantity: number; unitPrice: number }) => ({
          productId: i.productId,
          productName: i.productName,
          unit: i.unit || "pcs",
          quantity: Number(i.quantity) || 1,
          unitPrice: Number(i.unitPrice) || 0,
        })),
      },
    },
    include: { items: true },
  });

  return NextResponse.json({ quote: serializeDecimals(quote) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();

  if (body.action === "convert") {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const quote = await tx.quoteRequest.findUnique({
          where: { id: body.id },
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } },
            items: true,
          },
        });

        if (!quote) {
          throw new Error("Quote request not found");
        }
        if (quote.status !== "PENDING") {
          throw new Error(`Quote is already ${quote.status}`);
        }
        if (quote.items.length === 0) {
          throw new Error("Quote has no items");
        }

        const settings = await tx.shopSetting.upsert({
          where: { id: "default" },
          update: {},
          create: { id: "default" },
        });

        const invoiceNumber = `${settings.invoicePrefix}-${String(
          settings.nextInvoiceNumber
        ).padStart(4, "0")}`;

        let subtotal = 0;
        let gstAmount = 0;
        const lineRecords: {
          productId: string;
          productName: string;
          hsnCode: string;
          unit: string;
          quantity: number;
          unitPrice: number;
          purchasePrice: number;
          gstPercent: number;
          gstAmount: number;
          lineTotal: number;
        }[] = [];

        for (const item of quote.items) {
          const prod = await tx.product.findUniqueOrThrow({
            where: { id: item.productId },
          });
          const qty = Number(item.quantity);
          if (qty <= 0) continue;

          const agg = await tx.stockMovement.aggregate({
            where: { productId: prod.id, isCancelled: false },
            _sum: { quantity: true },
          });
          const currentStock = toNum(agg._sum.quantity);
          if (currentStock < qty) {
            throw new Error(
              `Insufficient stock for ${prod.name} (Available: ${currentStock})`
            );
          }

          const itemPrice = toNum(item.unitPrice);
          const prodSelling = toNum(prod.sellingPrice);
          const prodGst = toNum(prod.gstPercent);
          const rate = itemPrice > 0 ? itemPrice : prodSelling;
          const lineBase = rate * qty;
          const lineTax =
            Math.round(lineBase * (prodGst / 100) * 100) / 100;
          const lineTotal = Math.round((lineBase + lineTax) * 100) / 100;

          subtotal += lineBase;
          gstAmount += lineTax;

          lineRecords.push({
            productId: prod.id,
            productName: prod.name,
            hsnCode: prod.hsnCode,
            unit: prod.unit,
            quantity: qty,
            unitPrice: rate,
            purchasePrice: toNum(prod.purchasePrice),
            gstPercent: prodGst,
            gstAmount: lineTax,
            lineTotal,
          });
        }

        const grandTotal = Math.max(
          0,
          Math.round((subtotal + gstAmount) * 100) / 100
        );

        const matchedCustomer = quote.user.email
          ? await tx.customer.findFirst({ where: { email: quote.user.email } })
          : null;

        const invoice = await tx.sale.create({
          data: {
            invoiceNumber,
            customerId: matchedCustomer?.id ?? null,
            customerName: matchedCustomer?.name || quote.user.name || "Customer",
            customerPhone: matchedCustomer?.phone || quote.user.phone || null,
            subtotal: Math.round(subtotal * 100) / 100,
            discountAmount: 0,
            gstAmount: Math.round(gstAmount * 100) / 100,
            grandTotal,
            paidAmount: grandTotal,
            paymentMode: "CASH",
            status: "PAID",
            userId: session.user.id,
            items: { create: lineRecords },
          },
          include: { items: true },
        });

        for (const l of lineRecords) {
          await tx.stockMovement.create({
            data: {
              productId: l.productId,
              type: "OUT",
              quantity: -l.quantity,
              reason: "Converted from Quote",
              reference: invoiceNumber,
              userId: session.user.id,
            },
          });
        }

        await tx.shopSetting.update({
          where: { id: "default" },
          data: { nextInvoiceNumber: { increment: 1 } },
        });

        const updatedQuote = await tx.quoteRequest.update({
          where: { id: quote.id },
          data: { status: "CONVERTED" },
          include: { user: { select: { name: true, phone: true } }, items: true },
        });

        return { quote: updatedQuote, invoice };
      });

      return NextResponse.json(result);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to convert quote" },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.quoteRequest.update({
    where: { id: body.id },
    data: { status: body.status },
  });
  return NextResponse.json({ quote: updated });
}
