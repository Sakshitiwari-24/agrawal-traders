import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  calculateLineItem,
  calculateQuotationTotals,
  computeEffectiveStatus,
  formatQuotationCode,
} from "@/lib/quotation";

function formatSeqNumber(prefix: string, seq: number): string {
  const year = new Date().getFullYear();
  return `${prefix || "QT"}-${year}-${String(seq).padStart(4, "0")}`;
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status")?.trim() || "";
  const brandFilter = searchParams.get("brand")?.trim() || "";
  const customerFilter = searchParams.get("customerId")?.trim() || "";
  const from = searchParams.get("from")?.trim() || "";
  const to = searchParams.get("to")?.trim() || "";
  const q = searchParams.get("q")?.trim().toLowerCase() || "";

  const allQuotations = await prisma.quotation.findMany({
    include: {
      items: true,
      customer: { select: { id: true, name: true, phone: true } },
      sales: { select: { id: true, invoiceNumber: true, grandTotal: true } },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  // Group counts for split requests
  const groupCounts = new Map<string, number>();
  for (const row of allQuotations) {
    if (row.requestGroupId) {
      groupCounts.set(
        row.requestGroupId,
        (groupCounts.get(row.requestGroupId) ?? 0) + 1
      );
    }
  }

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const thisMonth = todayIso.slice(0, 7);

  let openCount = 0;
  let pendingValue = 0;
  let followUpsDueToday = 0;
  let acceptedThisMonth = 0;

  const enriched = allQuotations.map((row) => {
    const plainRow = serializeDecimals(row);
    const effectiveStatus = computeEffectiveStatus(plainRow, now);
    const brands = Array.from(
      new Set(plainRow.items.map((it) => it.brand).filter(Boolean))
    );
    const displayNumber = formatQuotationCode(
      plainRow.quotationNumber,
      plainRow.revisionNo
    );

    if (!plainRow.isSuperseded) {
      if (
        effectiveStatus === "DRAFT" ||
        effectiveStatus === "SENT" ||
        effectiveStatus === "PARTIALLY_BILLED"
      ) {
        openCount += 1;
        pendingValue += toNum(plainRow.grandTotal);
      }
      if (
        plainRow.followUpDate &&
        plainRow.followUpDate.toISOString().slice(0, 10) <= todayIso &&
        effectiveStatus !== "ACCEPTED" &&
        effectiveStatus !== "REJECTED"
      ) {
        followUpsDueToday += 1;
      }
      if (
        effectiveStatus === "ACCEPTED" &&
        plainRow.updatedAt.toISOString().slice(0, 7) === thisMonth
      ) {
        acceptedThisMonth += 1;
      }
    }

    return {
      ...plainRow,
      displayNumber,
      effectiveStatus,
      brands,
      groupSize: plainRow.requestGroupId
        ? groupCounts.get(plainRow.requestGroupId) ?? 1
        : 1,
    };
  });

  const filtered = enriched.filter((row) => {
    if (statusFilter && statusFilter !== "ALL") {
      if (row.effectiveStatus !== statusFilter) return false;
    }
    if (brandFilter) {
      if (
        row.brand !== brandFilter &&
        !row.brands.includes(brandFilter)
      ) {
        return false;
      }
    }
    if (customerFilter && row.customerId !== customerFilter) {
      return false;
    }
    const dateIso = row.date.toISOString().slice(0, 10);
    if (from && dateIso < from) return false;
    if (to && dateIso > to) return false;
    if (q) {
      const hay = `${row.displayNumber} ${row.customerName} ${
        row.customerPhone ?? ""
      } ${row.brands.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({
    quotations: filtered,
    stats: {
      openCount,
      pendingValue: Math.round(pendingValue * 100) / 100,
      followUpsDueToday,
      acceptedThisMonth,
    },
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json(
      { error: "At least one item is required" },
      { status: 400 }
    );
  }

  const mode = body.mode === "split" ? "split" : "single";
  const status = body.status === "SENT" ? "SENT" : "DRAFT";

  try {
    const createdQuotations = await prisma.$transaction(async (tx) => {
      const settings = await tx.shopSetting.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default" },
      });

      const productIds = Array.from(
        new Set(rawItems.map((i: { productId: string }) => i.productId))
      ) as string[];
      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds } },
        include: { brand: { select: { name: true } } },
      });
      const prodMap = new Map(dbProducts.map((p) => [p.id, p]));

      interface NormalizedItem {
        productId: string;
        brand: string;
        description: string;
        variant: string | null;
        quantity: number;
        unit: string;
        rate: number;
        purchasePriceSnapshot: number;
        discountPercent: number;
        gstPercent: number;
        lineTotal: number;
      }

      const normalized: NormalizedItem[] = rawItems.map(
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
          if (!prod) {
            throw new Error(`Product not found: ${raw.productId}`);
          }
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

      let customerName = (body.customerName || "Walk-in Customer").trim();
      let customerPhone = body.customerPhone?.trim() || null;
      let customerAddress = body.customerAddress?.trim() || null;
      let customerGstin = body.customerGstin?.trim() || null;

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

      const quoteDate = body.date ? new Date(body.date) : new Date();
      const validUntil = body.validUntil
        ? new Date(body.validUntil)
        : new Date(
            quoteDate.getTime() +
              (settings.defaultValidityDays || 15) * 86400000
          );
      const followUpDate = body.followUpDate
        ? new Date(body.followUpDate)
        : null;
      const transportCharges = Math.max(
        0,
        Number(body.transportCharges) || 0
      );
      const otherCharges = Math.max(0, Number(body.otherCharges) || 0);
      const terms =
        typeof body.terms === "string"
          ? body.terms
          : settings.defaultTerms ?? "";

      let nextSeq = settings.nextQuotationNumber;

      if (mode === "split") {
        const totalsAll = calculateQuotationTotals(normalized, 0, 0);
        const groupId = `GRP-${Date.now().toString(36).toUpperCase()}`;
        const results = [];

        for (let idx = 0; idx < totalsAll.brandGroups.length; idx++) {
          const grp = totalsAll.brandGroups[idx];
          const grpItems = grp.items.map((x) => x.item);
          const grpTotals = calculateQuotationTotals(
            grpItems,
            idx === 0 ? transportCharges : 0,
            idx === 0 ? otherCharges : 0
          );
          const qNumber = formatSeqNumber(settings.quotationPrefix, nextSeq);
          nextSeq += 1;

          const created = await tx.quotation.create({
            data: {
              quotationNumber: qNumber,
              requestGroupId: groupId,
              brand: grp.brand,
              customerId: body.customerId || null,
              customerName,
              customerPhone,
              customerAddress,
              customerGstin,
              date: quoteDate,
              validUntil,
              status,
              followUpDate,
              subtotal: grpTotals.subtotal,
              discountTotal: grpTotals.discountTotal,
              gstTotal: grpTotals.gstTotal,
              transportCharges: grpTotals.transportCharges,
              otherCharges: grpTotals.otherCharges,
              roundOff: grpTotals.roundOff,
              grandTotal: grpTotals.grandTotal,
              notes: body.notes?.trim() || null,
              terms,
              createdById: session.user.id,
              createdByName: session.user.name,
              items: {
                create: grpItems.map((it) => ({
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
                })),
              },
            },
            include: { items: true },
          });
          results.push(created);
        }

        await tx.shopSetting.update({
          where: { id: "default" },
          data: { nextQuotationNumber: nextSeq },
        });

        return results;
      }

      // Single quotation mode
      const totals = calculateQuotationTotals(
        normalized,
        transportCharges,
        otherCharges
      );
      const qNumber = formatSeqNumber(settings.quotationPrefix, nextSeq);
      nextSeq += 1;

      const created = await tx.quotation.create({
        data: {
          quotationNumber: qNumber,
          brand: null,
          customerId: body.customerId || null,
          customerName,
          customerPhone,
          customerAddress,
          customerGstin,
          date: quoteDate,
          validUntil,
          status,
          followUpDate,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          gstTotal: totals.gstTotal,
          transportCharges: totals.transportCharges,
          otherCharges: totals.otherCharges,
          roundOff: totals.roundOff,
          grandTotal: totals.grandTotal,
          notes: body.notes?.trim() || null,
          terms,
          createdById: session.user.id,
          createdByName: session.user.name,
          items: {
            create: normalized.map((it) => ({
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
            })),
          },
        },
        include: { items: true },
      });

      await tx.shopSetting.update({
        where: { id: "default" },
        data: { nextQuotationNumber: nextSeq },
      });

      return [created];
    });

    for (const qCreated of createdQuotations) {
      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "QUOTATION_CREATE",
        entity: "Quotation",
        entityId: qCreated.id,
        details: `Created quotation ${qCreated.quotationNumber} for ${
          qCreated.customerName
        } (₹${toNum(qCreated.grandTotal)}, ${qCreated.status})`,
      });
    }

    return NextResponse.json(
      {
        quotation: serializeDecimals(createdQuotations[0]),
        quotations: serializeDecimals(createdQuotations),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create quotation",
      },
      { status: 400 }
    );
  }
}
