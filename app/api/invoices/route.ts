import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import {
  calculateEarnedPoints,
  calculateExpiryDate,
  calculateRedemptionDiscount,
} from "@/lib/rewards";
import {
  getOrCreateRewardSettings,
  recomputeRewardAccount,
  recordRewardTransaction,
} from "@/lib/rewards-server";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let where = {};
  if (session.user.role === "CUSTOMER" && session.user.email) {
    where = { customer: { email: session.user.email } };
  }

  const sales = await prisma.sale.findMany({
    where,
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ invoices: serializeDecimals(sales) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "CASHIER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const settings = await tx.shopSetting.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default" },
      });
      const rewardSettings = await getOrCreateRewardSettings(tx);

      const customer = body.customerId
        ? await tx.customer.findUnique({ where: { id: body.customerId } })
        : null;
      const isDealer = customer?.category === "DEALER";
      const dealerDiscPct = isDealer
        ? toNum(customer?.dealerDiscountPercent)
        : 0;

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
        discount: number;
        gstPercent: number;
        gstAmount: number;
        lineTotal: number;
      }[] = [];

      for (const item of items) {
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

        let rate = Number(item.unitPrice ?? toNum(prod.sellingPrice));
        let itemDisc = Math.max(0, Number(item.discount) || 0);
        let gstPct = toNum(prod.gstPercent);

        if (body.quotationId && item.quotationItemId) {
          const qItem = await tx.quotationItem.findUniqueOrThrow({
            where: { id: item.quotationItemId },
          });
          if (qItem.quotationId !== body.quotationId) {
            throw new Error("Quotation item mismatch");
          }
          const remainingQuoted =
            Math.round((toNum(qItem.quantity) - toNum(qItem.billedQty)) * 100) / 100;
          if (qty > remainingQuoted + 0.001) {
            throw new Error(
              `Cannot bill more than remaining quoted qty (${remainingQuoted}) for ${prod.name}`
            );
          }
          // Locked rate & discount from quotation
          rate = toNum(qItem.rate);
          gstPct = toNum(qItem.gstPercent);
          itemDisc =
            Math.round(rate * qty * (toNum(qItem.discountPercent) / 100) * 100) / 100;

          await tx.quotationItem.update({
            where: { id: qItem.id },
            data: { billedQty: { increment: qty } },
          });
        } else if (isDealer && dealerDiscPct > 0 && itemDisc === 0) {
          itemDisc =
            Math.round(rate * qty * (dealerDiscPct / 100) * 100) / 100;
        }

        const lineBase = Math.max(0, rate * qty - itemDisc);
        const lineTax = Math.round(lineBase * (gstPct / 100) * 100) / 100;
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
          discount: itemDisc,
          gstPercent: gstPct,
          gstAmount: lineTax,
          lineTotal,
        });
      }

      const discount = Math.max(0, Number(body.discountAmount) || 0);
      const billBeforePoints = Math.max(
        0,
        Math.round((subtotal + gstAmount - discount) * 100) / 100
      );

      let pointsRedeemed = 0;
      let pointsDiscount = 0;
      const requestedPoints = Math.floor(Number(body.pointsToRedeem) || 0);

      if (requestedPoints > 0) {
        if (!customer || customer.category !== "REGULAR") {
          throw new Error(
            "Points redemption is only available for REGULAR customers."
          );
        }
        const liveAcc = await recomputeRewardAccount(tx, customer.id);
        const red = calculateRedemptionDiscount(
          requestedPoints,
          billBeforePoints,
          liveAcc.pointsBalance,
          rewardSettings
        );
        if (!red.valid) {
          throw new Error(red.error || "Invalid points redemption");
        }
        pointsRedeemed = red.pointsRedeemed;
        pointsDiscount = red.discountRupees;
      }

      const grandTotal = Math.max(
        0,
        Math.round((billBeforePoints - pointsDiscount) * 100) / 100
      );
      const pointsEarned =
        customer && customer.category === "REGULAR"
          ? calculateEarnedPoints(grandTotal, rewardSettings)
          : 0;

      const paymentMode = String(body.paymentMode || "CASH");
      const paidAmount =
        paymentMode === "CREDIT"
          ? Math.min(grandTotal, Number(body.paidAmount) || 0)
          : body.paidAmount !== undefined && body.paidAmount !== ""
          ? Math.min(grandTotal, Number(body.paidAmount))
          : grandTotal;

      const due = Math.round((grandTotal - paidAmount) * 100) / 100;
      const status = due <= 0.01 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";

      const customerName = customer?.name || body.customerName || "Walk-in Customer";
      const customerPhone = customer?.phone || body.customerPhone || null;

      const created = await tx.sale.create({
        data: {
          invoiceNumber,
          customerId: customer?.id ?? null,
          customerName,
          customerPhone,
          quotationId: body.quotationId || null,
          subtotal: Math.round(subtotal * 100) / 100,
          discountAmount: discount,
          dealerDiscountPercent: dealerDiscPct,
          pointsRedeemed,
          pointsDiscount,
          pointsEarned,
          gstAmount: Math.round(gstAmount * 100) / 100,
          grandTotal,
          paidAmount,
          paymentMode,
          status,
          userId: session.user.id,
          items: {
            create: lineRecords,
          },
        },
        include: { items: true },
      });

      if (customer && pointsRedeemed > 0) {
        await recordRewardTransaction(tx, {
          customerId: customer.id,
          type: "REDEEM",
          points: -pointsRedeemed,
          reason: `Redeemed on invoice ${invoiceNumber} (-₹${pointsDiscount})`,
          relatedSaleId: created.id,
          createdById: session.user.id,
          createdByName: session.user.name || "POS",
        });
      }

      if (customer && pointsEarned > 0) {
        await recordRewardTransaction(tx, {
          customerId: customer.id,
          type: "EARN",
          points: pointsEarned,
          reason: `Earned on invoice ${invoiceNumber} (₹${grandTotal})`,
          relatedSaleId: created.id,
          expiresAt: calculateExpiryDate(new Date(), rewardSettings.expiryMonths),
          createdById: session.user.id,
          createdByName: session.user.name || "POS",
        });
      }

      for (const l of lineRecords) {
        await tx.stockMovement.create({
          data: {
            productId: l.productId,
            type: "OUT",
            quantity: -l.quantity,
            reason: "POS Sale",
            reference: invoiceNumber,
            userId: session.user.id,
          },
        });
      }

      if (due > 0 && body.customerId) {
        await tx.customer.update({
          where: { id: body.customerId },
          data: { udhaarBalance: { increment: due } },
        });
      }

      await tx.shopSetting.update({
        where: { id: "default" },
        data: { nextInvoiceNumber: { increment: 1 } },
      });

      if (body.quotationId) {
        const qItems = await tx.quotationItem.findMany({
          where: { quotationId: body.quotationId },
        });
        const allBilled =
          qItems.length > 0 &&
          qItems.every((qi) => toNum(qi.billedQty) >= toNum(qi.quantity) - 0.001);
        const anyBilled = qItems.some((qi) => toNum(qi.billedQty) > 0);
        if (anyBilled) {
          await tx.quotation.update({
            where: { id: body.quotationId },
            data: { status: allBilled ? "ACCEPTED" : "PARTIALLY_BILLED" },
          });
        }
      }

      return created;
    });

    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "SALE_CREATE",
      entity: "Sale",
      entityId: sale.id,
      details: `Created invoice ${sale.invoiceNumber} for ${sale.customerName} — Total ₹${toNum(
        sale.grandTotal
      )} (${sale.paymentMode})`,
    });
    logger.info("sale.created", `Invoice ${sale.invoiceNumber} created`, {
      saleId: sale.id,
      grandTotal: toNum(sale.grandTotal),
    });

    return NextResponse.json({ invoice: serializeDecimals(sale) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create sale" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const sale = await prisma.$transaction(async (tx) => {
    const existing = await tx.sale.findUniqueOrThrow({
      where: { id: body.id },
      include: { items: true },
    });
    if (existing.status === "VOID") {
      throw new Error("Sale is already voided.");
    }

    for (const item of existing.items) {
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: "ADJUST",
          quantity: item.quantity,
          reason: `Void ${existing.invoiceNumber}: ${body.reason || "Return"}`,
          reference: existing.invoiceNumber,
          userId: session.user.id,
        },
      });
    }

    const unpaid = Math.max(0, toNum(existing.grandTotal) - toNum(existing.paidAmount));
    if (unpaid > 0 && existing.customerId) {
      await tx.customer.update({
        where: { id: existing.customerId },
        data: { udhaarBalance: { decrement: unpaid } },
      });
    }

    if (existing.customerId) {
      const rewardSettings = await getOrCreateRewardSettings(tx);
      if (existing.pointsEarned > 0) {
        await recordRewardTransaction(tx, {
          customerId: existing.customerId,
          type: "ADJUST",
          points: -existing.pointsEarned,
          reason: `Reversed earned points for voided invoice ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          createdById: session.user.id,
          createdByName: session.user.name || "Admin",
        });
      }
      if (existing.pointsRedeemed > 0) {
        await recordRewardTransaction(tx, {
          customerId: existing.customerId,
          type: "ADJUST",
          points: existing.pointsRedeemed,
          reason: `Restored redeemed points for voided invoice ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          expiresAt: calculateExpiryDate(new Date(), rewardSettings.expiryMonths),
          createdById: session.user.id,
          createdByName: session.user.name || "Admin",
        });
      }
    }

    const voided = await tx.sale.update({
      where: { id: existing.id },
      data: { status: "VOID", voidReason: body.reason || "Voided by Admin" },
      include: { items: true },
    });
    return voided;
  });

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "INVOICE_VOID",
    entity: "Sale",
    entityId: sale.id,
    details: `Voided ${sale.invoiceNumber} (₹${sale.grandTotal})${
      sale.pointsEarned > 0 || sale.pointsRedeemed > 0
        ? ` [Reversed earned ${sale.pointsEarned} pts, restored redeemed ${sale.pointsRedeemed} pts]`
        : ""
    } — Reason: ${body.reason || "Voided by Admin"}`,
  });

  return NextResponse.json({ invoice: serializeDecimals(sale) });
}
