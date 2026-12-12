import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { createInvoiceTx } from "@/lib/invoice-service";
import { prisma } from "@/lib/prisma";
import { getStockMap } from "@/lib/stock";
import {
  calculateLineItem,
  calculateQuotationTotals,
  computeEffectiveStatus,
} from "@/lib/quotation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: { select: { sku: true, hsnCode: true } },
        },
      },
      customer: true,
      sales: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          invoiceNumber: true,
          grandTotal: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });

  if (!quotation) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  const rootId = quotation.parentQuotationId || quotation.id;
  const [settings, stockMap, revisions, groupQuotations] = await Promise.all([
    prisma.shopSetting.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
    getStockMap(quotation.items.map((i) => i.productId)),
    prisma.quotation.findMany({
      where: {
        OR: [{ id: rootId }, { parentQuotationId: rootId }],
      },
      orderBy: { revisionNo: "asc" },
      select: {
        id: true,
        quotationNumber: true,
        revisionNo: true,
        isSuperseded: true,
        status: true,
        validUntil: true,
        grandTotal: true,
        createdAt: true,
      },
    }),
    quotation.requestGroupId
      ? prisma.quotation.findMany({
          where: { requestGroupId: quotation.requestGroupId },
          orderBy: { quotationNumber: "asc" },
          select: {
            id: true,
            quotationNumber: true,
            revisionNo: true,
            brand: true,
            status: true,
            validUntil: true,
            grandTotal: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const plainQuotation = serializeDecimals(quotation);
  const enrichedItems = plainQuotation.items.map((it) => ({
    ...it,
    currentStock: stockMap[it.productId] ?? 0,
  }));

  return NextResponse.json({
    quotation: {
      ...plainQuotation,
      items: enrichedItems,
    },
    effectiveStatus: computeEffectiveStatus({
      ...plainQuotation,
      items: enrichedItems,
    }),
    revisions: serializeDecimals(revisions),
    groupQuotations: serializeDecimals(groupQuotations),
    settings,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const action = body.action;

  try {
    if (action === "convert_to_sale") {
      const paymentMode = String(body.paymentMode || "CASH");
      const paidAmount = body.paidAmount;

      const result = await prisma.$transaction(async (tx) => {
        const quotation = await tx.quotation.findUniqueOrThrow({
          where: { id },
          include: { items: true },
        });

        if (quotation.status === "CONVERTED") {
          throw new Error("Quotation has already been converted to a sale.");
        }
        if (quotation.status === "REJECTED") {
          throw new Error("Cannot convert a REJECTED quotation.");
        }
        if (quotation.items.length === 0) {
          throw new Error("Quotation has no items to convert.");
        }

        const existingSale = await tx.sale.findUnique({
          where: { sourceQuotationId: quotation.id },
          select: { id: true, invoiceNumber: true },
        });
        if (existingSale) {
          throw new Error(
            `Quotation already converted to invoice ${existingSale.invoiceNumber}.`
          );
        }

        const sale = await createInvoiceTx(
          tx,
          {
            customerId: quotation.customerId,
            customerName: quotation.customerName,
            customerPhone: quotation.customerPhone,
            quotationId: quotation.id,
            sourceQuotationId: quotation.id,
            source: "QUOTATION",
            notes: `Converted from quotation ${quotation.quotationNumber}`,
            paymentMode,
            paidAmount,
            items: quotation.items.map((it) => {
              const rem = Math.max(
                0,
                toNum(it.quantity) - toNum(it.billedQty)
              );
              const qtyToBill = rem > 0 ? rem : toNum(it.quantity);
              return {
                productId: it.productId,
                quotationItemId: it.id,
                quantity: qtyToBill,
              };
            }),
          },
          { id: session.user.id, name: session.user.name }
        );

        const updatedQuotation = await tx.quotation.update({
          where: { id: quotation.id },
          data: { status: "CONVERTED" },
          include: { items: true },
        });

        return { quotation: updatedQuotation, sale };
      });

      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "QUOTATION_CONVERT",
        entity: "Quotation",
        entityId: id,
        details: `Converted ${result.quotation.quotationNumber} into invoice ${result.sale.invoiceNumber}`,
      });

      return NextResponse.json(
        {
          quotation: serializeDecimals(result.quotation),
          invoice: serializeDecimals(result.sale),
        },
        { status: 201 }
      );
    }

    if (action === "status") {
      const nextStatus = String(body.status || "");
      if (
        ![
          "DRAFT",
          "SENT",
          "ACCEPTED",
          "REJECTED",
          "PARTIALLY_BILLED",
          "CONVERTED",
        ].includes(nextStatus)
      ) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      const updated = await prisma.quotation.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(body.followUpDate !== undefined
            ? { followUpDate: body.followUpDate ? new Date(body.followUpDate) : null }
            : {}),
        },
        include: { items: true },
      });
      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "QUOTATION_STATUS",
        entity: "Quotation",
        entityId: updated.id,
        details: `Updated ${updated.quotationNumber} status to ${updated.status}`,
      });
      return NextResponse.json({ quotation: serializeDecimals(updated) });
    }

    if (action === "revise") {
      const revised = await prisma.$transaction(async (tx) => {
        const current = await tx.quotation.findUniqueOrThrow({
          where: { id },
          include: { items: true },
        });
        const rootId = current.parentQuotationId || current.id;
        const root = await tx.quotation.findUniqueOrThrow({
          where: { id: rootId },
        });
        const siblings = await tx.quotation.findMany({
          where: { OR: [{ id: rootId }, { parentQuotationId: rootId }] },
          select: { id: true, revisionNo: true },
        });
        const maxRev = Math.max(0, ...siblings.map((s) => s.revisionNo));
        const nextRev = maxRev + 1;
        const baseNum = root.quotationNumber.replace(/-R\d+$/, "");
        const revNumber = `${baseNum}-R${nextRev}`;

        await tx.quotation.updateMany({
          where: { OR: [{ id: rootId }, { parentQuotationId: rootId }] },
          data: { isSuperseded: true },
        });

        const settings = await tx.shopSetting.upsert({
          where: { id: "default" },
          update: {},
          create: { id: "default" },
        });

        const validUntil = new Date(
          Date.now() + (settings.defaultValidityDays || 15) * 86400000
        );

        return tx.quotation.create({
          data: {
            quotationNumber: revNumber,
            parentQuotationId: rootId,
            revisionNo: nextRev,
            isSuperseded: false,
            requestGroupId: current.requestGroupId,
            brand: current.brand,
            customerId: current.customerId,
            customerName: current.customerName,
            customerPhone: current.customerPhone,
            customerAddress: current.customerAddress,
            customerGstin: current.customerGstin,
            date: new Date(),
            validUntil,
            status: "DRAFT",
            followUpDate: current.followUpDate,
            subtotal: current.subtotal,
            discountTotal: current.discountTotal,
            gstTotal: current.gstTotal,
            transportCharges: current.transportCharges,
            otherCharges: current.otherCharges,
            roundOff: current.roundOff,
            grandTotal: current.grandTotal,
            notes: current.notes,
            terms: current.terms,
            createdById: session.user.id,
            createdByName: session.user.name,
            items: {
              create: current.items.map((it) => ({
                productId: it.productId,
                brand: it.brand,
                description: it.description,
                variant: it.variant,
                quantity: it.quantity,
                unit: it.unit,
                rate: it.rate,
                purchasePriceSnapshot: it.purchasePriceSnapshot,
                discountPercent: it.discountPercent,
                gstPercent: it.gstPercent,
                lineTotal: it.lineTotal,
                billedQty: 0,
              })),
            },
          },
          include: { items: true },
        });
      });
      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "QUOTATION_REVISE",
        entity: "Quotation",
        entityId: revised.id,
        details: `Created revision ${revised.quotationNumber} (₹${toNum(
          revised.grandTotal
        )})`,
      });
      return NextResponse.json({ quotation: serializeDecimals(revised) }, { status: 201 });
    }

    if (action === "duplicate") {
      const dup = await prisma.$transaction(async (tx) => {
        const src = await tx.quotation.findUniqueOrThrow({
          where: { id },
          include: { items: true },
        });
        const settings = await tx.shopSetting.upsert({
          where: { id: "default" },
          update: {},
          create: { id: "default" },
        });
        const year = new Date().getFullYear();
        const qNumber = `${settings.quotationPrefix || "QT"}-${year}-${String(
          settings.nextQuotationNumber
        ).padStart(4, "0")}`;

        let customerId = body.customerId !== undefined ? body.customerId || null : src.customerId;
        let customerName = body.customerName?.trim() || src.customerName;
        let customerPhone = body.customerPhone !== undefined ? body.customerPhone || null : src.customerPhone;
        let customerAddress = body.customerAddress !== undefined ? body.customerAddress || null : src.customerAddress;
        let customerGstin = body.customerGstin !== undefined ? body.customerGstin || null : src.customerGstin;

        if (body.customerId) {
          const cust = await tx.customer.findUnique({
            where: { id: body.customerId },
          });
          if (cust) {
            customerId = cust.id;
            customerName = cust.name;
            customerPhone = cust.phone;
            customerAddress = cust.address;
            customerGstin = cust.gstin;
          }
        }

        const validUntil = new Date(
          Date.now() + (settings.defaultValidityDays || 15) * 86400000
        );

        const created = await tx.quotation.create({
          data: {
            quotationNumber: qNumber,
            brand: src.brand,
            customerId,
            customerName,
            customerPhone,
            customerAddress,
            customerGstin,
            date: new Date(),
            validUntil,
            status: "DRAFT",
            subtotal: src.subtotal,
            discountTotal: src.discountTotal,
            gstTotal: src.gstTotal,
            transportCharges: src.transportCharges,
            otherCharges: src.otherCharges,
            roundOff: src.roundOff,
            grandTotal: src.grandTotal,
            notes: src.notes,
            terms: src.terms,
            createdById: session.user.id,
            createdByName: session.user.name,
            items: {
              create: src.items.map((it) => ({
                productId: it.productId,
                brand: it.brand,
                description: it.description,
                variant: it.variant,
                quantity: it.quantity,
                unit: it.unit,
                rate: it.rate,
                purchasePriceSnapshot: it.purchasePriceSnapshot,
                discountPercent: it.discountPercent,
                gstPercent: it.gstPercent,
                lineTotal: it.lineTotal,
                billedQty: 0,
              })),
            },
          },
          include: { items: true },
        });

        await tx.shopSetting.update({
          where: { id: "default" },
          data: { nextQuotationNumber: { increment: 1 } },
        });

        return created;
      });
      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "QUOTATION_DUPLICATE",
        entity: "Quotation",
        entityId: dup.id,
        details: `Duplicated quotation as ${dup.quotationNumber} for ${dup.customerName}`,
      });
      return NextResponse.json({ quotation: serializeDecimals(dup) }, { status: 201 });
    }

    // Default / "edit" action: Draft only
    const edited = await prisma.$transaction(async (tx) => {
      const existing = await tx.quotation.findUniqueOrThrow({ where: { id } });
      if (existing.status !== "DRAFT" || existing.isSuperseded) {
        throw new Error("Only non-superseded DRAFT quotations can be edited");
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        throw new Error("At least one item is required");
      }

      const productIds = Array.from(
        new Set(rawItems.map((i: { productId: string }) => i.productId))
      ) as string[];
      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds } },
        include: { brand: { select: { name: true } } },
      });
      const prodMap = new Map(dbProducts.map((p) => [p.id, p]));

      const normalized = rawItems.map(
        (raw: {
          productId: string;
          brand?: string;
          description?: string;
          variant?: string;
          quantity: number;
          unit?: string;
          rate?: number;
          discountPercent?: number;
          gstPercent?: number;
        }) => {
          const prod = prodMap.get(raw.productId);
          if (!prod) throw new Error(`Product not found: ${raw.productId}`);
          const brandName =
            (raw.brand || prod.brand?.name || "General").trim() || "General";
          const qty = Math.max(0.01, Number(raw.quantity) || 1);
          const prodSell = toNum(prod.sellingPrice);
          const prodBuy = toNum(prod.purchasePrice);
          const prodGst = toNum(prod.gstPercent);
          const rate =
            raw.rate !== undefined ? Number(raw.rate) : prodSell;
          const discPct = Math.min(
            100,
            Math.max(0, Number(raw.discountPercent) || 0)
          );
          const gstPct =
            raw.gstPercent !== undefined
              ? Number(raw.gstPercent)
              : prodGst;
          const calc = calculateLineItem({
            brand: brandName,
            quantity: qty,
            rate,
            purchasePriceSnapshot: prodBuy,
            discountPercent: discPct,
            gstPercent: gstPct,
          });
          return {
            productId: prod.id,
            brand: brandName,
            description: raw.description?.trim() || prod.name,
            variant: raw.variant?.trim() || null,
            quantity: qty,
            unit: raw.unit?.trim() || prod.unit,
            rate,
            purchasePriceSnapshot: prodBuy,
            discountPercent: discPct,
            gstPercent: gstPct,
            lineTotal: calc.lineTotal,
          };
        }
      );

      const transportCharges = Math.max(0, Number(body.transportCharges) || 0);
      const otherCharges = Math.max(0, Number(body.otherCharges) || 0);
      const totals = calculateQuotationTotals(
        normalized,
        transportCharges,
        otherCharges
      );

      let customerName = (body.customerName || existing.customerName).trim();
      let customerPhone =
        body.customerPhone !== undefined
          ? body.customerPhone?.trim() || null
          : existing.customerPhone;
      let customerAddress =
        body.customerAddress !== undefined
          ? body.customerAddress?.trim() || null
          : existing.customerAddress;
      let customerGstin =
        body.customerGstin !== undefined
          ? body.customerGstin?.trim() || null
          : existing.customerGstin;

      if (body.customerId) {
        const cust = await tx.customer.findUnique({
          where: { id: body.customerId },
        });
        if (cust) {
          customerName = cust.name;
          customerPhone = cust.phone;
          customerAddress = cust.address;
          customerGstin = cust.gstin;
        }
      }

      await tx.quotationItem.deleteMany({ where: { quotationId: id } });

      return tx.quotation.update({
        where: { id },
        data: {
          customerId:
            body.customerId !== undefined
              ? body.customerId || null
              : existing.customerId,
          customerName,
          customerPhone,
          customerAddress,
          customerGstin,
          date: body.date ? new Date(body.date) : existing.date,
          validUntil: body.validUntil
            ? new Date(body.validUntil)
            : existing.validUntil,
          followUpDate:
            body.followUpDate !== undefined
              ? body.followUpDate
                ? new Date(body.followUpDate)
                : null
              : existing.followUpDate,
          status: body.status === "SENT" ? "SENT" : "DRAFT",
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          gstTotal: totals.gstTotal,
          transportCharges: totals.transportCharges,
          otherCharges: totals.otherCharges,
          roundOff: totals.roundOff,
          grandTotal: totals.grandTotal,
          notes:
            body.notes !== undefined
              ? body.notes?.trim() || null
              : existing.notes,
          terms: typeof body.terms === "string" ? body.terms : existing.terms,
          items: { create: normalized },
        },
        include: { items: true },
      });
    });

    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "QUOTATION_UPDATE",
      entity: "Quotation",
      entityId: edited.id,
      details: `Updated draft ${edited.quotationNumber} (₹${toNum(
        edited.grandTotal
      )})`,
    });

    return NextResponse.json({ quotation: serializeDecimals(edited) });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update quotation",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.quotation.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }
  if (existing.status !== "DRAFT") {
    return NextResponse.json(
      { error: "Only DRAFT quotations can be deleted" },
      { status: 400 }
    );
  }

  await prisma.quotation.delete({ where: { id } });
  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "QUOTATION_DELETE",
    entity: "Quotation",
    entityId: id,
    details: `Deleted draft quotation ${existing.quotationNumber}`,
  });
  return NextResponse.json({ ok: true });
}
