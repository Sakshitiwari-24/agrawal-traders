import type { Prisma } from "@prisma/client";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { calculateEarnedPoints, calculateExpiryDate, calculateRedemptionDiscount } from "@/lib/rewards";
import {
  getLockedRedemptionPoints,
  getOrCreateRewardSettings,
  recomputeRewardAccount,
  recordRewardTransaction,
} from "@/lib/rewards-server";

export type SaleSource = "POS" | "BILLING" | "QUOTATION" | "HISTORY";

export interface InvoiceLineInput {
  productId: string;
  quotationItemId?: string;
  quantity: number;
  unitPrice?: number;
  discount?: number;
}

export interface CreateInvoiceInput {
  items: InvoiceLineInput[];
  customerId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  quotationId?: string | null;
  sourceQuotationId?: string | null;
  source?: SaleSource;
  notes?: string | null;
  paymentMode?: string;
  discountAmount?: number;
  pointsToRedeem?: number;
  paidAmount?: number | string;
  createdAt?: string | Date;
}

export interface ActorInfo {
  id: string;
  name?: string | null;
}

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

async function getTxProductStock(
  tx: Prisma.TransactionClient,
  productId: string
): Promise<number> {
  const agg = await tx.stockMovement.aggregate({
    where: { productId, isCancelled: false },
    _sum: { quantity: true },
  });
  return r2(toNum(agg._sum.quantity));
}

export async function createInvoiceTx(
  tx: Prisma.TransactionClient,
  input: CreateInvoiceInput,
  actor: ActorInfo
) {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("Cart is empty");
  }

  if (input.sourceQuotationId) {
    const existingConverted = await tx.sale.findUnique({
      where: { sourceQuotationId: input.sourceQuotationId },
      select: { id: true, invoiceNumber: true },
    });
    if (existingConverted) {
      throw new Error(
        `Quotation was already converted to invoice ${existingConverted.invoiceNumber}.`
      );
    }
  }

  const settings = await tx.shopSetting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  const rewardSettings = await getOrCreateRewardSettings(tx);

  const customer = input.customerId
    ? await tx.customer.findUnique({ where: { id: input.customerId } })
    : null;
  const isDealer = customer?.category === "DEALER";
  const dealerDiscPct = isDealer ? toNum(customer?.dealerDiscountPercent) : 0;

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

  for (const item of input.items) {
    const prod = await tx.product.findUniqueOrThrow({
      where: { id: item.productId },
    });
    const qty = Number(item.quantity);
    if (qty <= 0) continue;

    const currentStock = await getTxProductStock(tx, prod.id);
    if (currentStock < qty) {
      throw new Error(
        `Insufficient stock for ${prod.name} (Available: ${currentStock})`
      );
    }

    let rate = Number(item.unitPrice ?? toNum(prod.sellingPrice));
    let itemDisc = Math.max(0, Number(item.discount) || 0);
    let gstPct = toNum(prod.gstPercent);

    if (input.quotationId && item.quotationItemId) {
      const qItem = await tx.quotationItem.findUniqueOrThrow({
        where: { id: item.quotationItemId },
      });
      if (qItem.quotationId !== input.quotationId) {
        throw new Error("Quotation item mismatch");
      }
      const remainingQuoted = r2(toNum(qItem.quantity) - toNum(qItem.billedQty));
      if (qty > remainingQuoted + 0.001) {
        throw new Error(
          `Cannot bill more than remaining quoted qty (${remainingQuoted}) for ${prod.name}`
        );
      }
      rate = toNum(qItem.rate);
      gstPct = toNum(qItem.gstPercent);
      itemDisc = r2(rate * qty * (toNum(qItem.discountPercent) / 100));

      await tx.quotationItem.update({
        where: { id: qItem.id },
        data: { billedQty: { increment: qty } },
      });
    } else if (isDealer && dealerDiscPct > 0 && itemDisc === 0) {
      itemDisc = r2(rate * qty * (dealerDiscPct / 100));
    }

    const lineBase = Math.max(0, rate * qty - itemDisc);
    const lineTax = r2(lineBase * (gstPct / 100));
    const lineTotal = r2(lineBase + lineTax);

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

  if (lineRecords.length === 0) {
    throw new Error("At least one item with positive quantity is required.");
  }

  const discount = Math.max(0, Number(input.discountAmount) || 0);
  const billBeforePoints = Math.max(0, r2(subtotal + gstAmount - discount));

  let pointsRedeemed = 0;
  let pointsDiscount = 0;
  const requestedPoints = Math.floor(Number(input.pointsToRedeem) || 0);

  if (requestedPoints > 0) {
    if (!customer || customer.category !== "REGULAR") {
      throw new Error(
        "Points redemption is only available for REGULAR customers."
      );
    }
    const liveAcc = await recomputeRewardAccount(tx, customer.id);
    const lockedPts = await getLockedRedemptionPoints(tx, customer.id);
    const availablePts = Math.max(0, liveAcc.pointsBalance - lockedPts);
    const red = calculateRedemptionDiscount(
      requestedPoints,
      billBeforePoints,
      availablePts,
      rewardSettings
    );
    if (!red.valid) {
      throw new Error(red.error || "Invalid points redemption");
    }
    pointsRedeemed = red.pointsRedeemed;
    pointsDiscount = red.discountRupees;
  }

  const grandTotal = Math.max(0, r2(billBeforePoints - pointsDiscount));
  const pointsEarned =
    customer && customer.category === "REGULAR"
      ? calculateEarnedPoints(grandTotal, rewardSettings)
      : 0;

  const paymentMode = String(input.paymentMode || "CASH");
  const paidAmount =
    paymentMode === "CREDIT"
      ? Math.min(grandTotal, Number(input.paidAmount) || 0)
      : input.paidAmount !== undefined && input.paidAmount !== ""
      ? Math.min(grandTotal, Number(input.paidAmount))
      : grandTotal;

  const due = r2(grandTotal - paidAmount);
  const status = due <= 0.01 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";

  const customerName =
    customer?.name || input.customerName || "Walk-in Customer";
  const customerPhone = customer?.phone || input.customerPhone || null;

  const createdAtDate = input.createdAt ? new Date(input.createdAt) : new Date();

  const created = await tx.sale.create({
    data: {
      invoiceNumber,
      customerId: customer?.id ?? null,
      customerName,
      customerPhone,
      quotationId: input.quotationId || null,
      sourceQuotationId: input.sourceQuotationId || null,
      source: input.source || "BILLING",
      notes: input.notes?.trim() || null,
      subtotal: r2(subtotal),
      discountAmount: discount,
      dealerDiscountPercent: dealerDiscPct,
      pointsRedeemed,
      pointsDiscount,
      pointsEarned,
      gstAmount: r2(gstAmount),
      grandTotal,
      paidAmount,
      paymentMode,
      status,
      userId: actor.id,
      createdAt: Number.isNaN(createdAtDate.getTime())
        ? new Date()
        : createdAtDate,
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
      createdById: actor.id,
      createdByName: actor.name || "POS",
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
      createdById: actor.id,
      createdByName: actor.name || "POS",
    });
  }

  for (const l of lineRecords) {
    await tx.stockMovement.create({
      data: {
        productId: l.productId,
        type: "OUT",
        quantity: -l.quantity,
        reason: `${created.source} Sale`,
        reference: invoiceNumber,
        userId: actor.id,
      },
    });
  }

  if (due > 0 && customer?.id) {
    await tx.customer.update({
      where: { id: customer.id },
      data: { udhaarBalance: { increment: due } },
    });
  }

  await tx.shopSetting.update({
    where: { id: "default" },
    data: { nextInvoiceNumber: { increment: 1 } },
  });

  if (input.quotationId && !input.sourceQuotationId) {
    const qItems = await tx.quotationItem.findMany({
      where: { quotationId: input.quotationId },
    });
    const allBilled =
      qItems.length > 0 &&
      qItems.every((qi) => toNum(qi.billedQty) >= toNum(qi.quantity) - 0.001);
    const anyBilled = qItems.some((qi) => toNum(qi.billedQty) > 0);
    if (anyBilled) {
      await tx.quotation.update({
        where: { id: input.quotationId },
        data: { status: allBilled ? "ACCEPTED" : "PARTIALLY_BILLED" },
      });
    }
  }

  return created;
}

export async function updateInvoiceTx(
  tx: Prisma.TransactionClient,
  saleId: string,
  input: {
    customerId?: string | null;
    customerName?: string | null;
    customerPhone?: string | null;
    paymentMode?: string;
    discountAmount?: number;
    paidAmount?: number;
    notes?: string | null;
    createdAt?: string;
    items: {
      productId: string;
      quantity: number;
      unitPrice: number;
      discount?: number;
      gstPercent?: number;
    }[];
  },
  actor: ActorInfo
) {
  const existing = await tx.sale.findUniqueOrThrow({
    where: { id: saleId },
    include: { items: true },
  });

  if (existing.deletedAt) {
    throw new Error("Cannot edit a deleted invoice. Restore it first.");
  }
  if (existing.status === "VOID") {
    throw new Error("Cannot edit a voided invoice.");
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("At least one item is required.");
  }

  // Build old qty map by productId
  const oldQtyByProd = new Map<string, number>();
  for (const it of existing.items) {
    oldQtyByProd.set(
      it.productId,
      r2((oldQtyByProd.get(it.productId) ?? 0) + toNum(it.quantity))
    );
  }

  const newQtyByProd = new Map<string, number>();
  for (const it of input.items) {
    const q = Number(it.quantity);
    if (q <= 0) continue;
    newQtyByProd.set(
      it.productId,
      r2((newQtyByProd.get(it.productId) ?? 0) + q)
    );
  }

  // Reconcile stock differences per productId
  const allProdIds = new Set([...oldQtyByProd.keys(), ...newQtyByProd.keys()]);
  for (const prodId of allProdIds) {
    const oldQ = oldQtyByProd.get(prodId) ?? 0;
    const newQ = newQtyByProd.get(prodId) ?? 0;
    const delta = r2(newQ - oldQ); // positive = need more OUT; negative = return IN
    if (Math.abs(delta) < 0.001) continue;

    if (delta > 0) {
      const avail = await getTxProductStock(tx, prodId);
      if (avail < delta) {
        const p = await tx.product.findUnique({
          where: { id: prodId },
          select: { name: true },
        });
        throw new Error(
          `Insufficient stock for ${p?.name ?? prodId} (Need additional ${delta}, Available: ${avail})`
        );
      }
      await tx.stockMovement.create({
        data: {
          productId: prodId,
          type: "OUT",
          quantity: -delta,
          reason: `Edited ${existing.invoiceNumber} (+${delta} billed)`,
          reference: existing.invoiceNumber,
          userId: actor.id,
        },
      });
    } else {
      await tx.stockMovement.create({
        data: {
          productId: prodId,
          type: "ADJUST",
          quantity: Math.abs(delta),
          reason: `Edited ${existing.invoiceNumber} (${delta} returned)`,
          reference: existing.invoiceNumber,
          userId: actor.id,
        },
      });
    }
  }

  const nextCustomer = input.customerId
    ? await tx.customer.findUnique({ where: { id: input.customerId } })
    : null;

  let subtotal = 0;
  let gstAmount = 0;
  const newLines: {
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

  for (const it of input.items) {
    const qty = Number(it.quantity);
    if (qty <= 0) continue;
    const prod = await tx.product.findUniqueOrThrow({
      where: { id: it.productId },
    });
    const rate = Math.max(0, Number(it.unitPrice) || 0);
    const disc = Math.max(0, Number(it.discount) || 0);
    const gstPct =
      it.gstPercent !== undefined ? Math.max(0, Number(it.gstPercent)) : toNum(prod.gstPercent);

    const lineBase = Math.max(0, rate * qty - disc);
    const lineTax = r2(lineBase * (gstPct / 100));
    const lineTotal = r2(lineBase + lineTax);

    subtotal += lineBase;
    gstAmount += lineTax;

    newLines.push({
      productId: prod.id,
      productName: prod.name,
      hsnCode: prod.hsnCode,
      unit: prod.unit,
      quantity: qty,
      unitPrice: rate,
      purchasePrice: toNum(prod.purchasePrice),
      discount: disc,
      gstPercent: gstPct,
      gstAmount: lineTax,
      lineTotal,
    });
  }

  const discountAmount = Math.max(0, Number(input.discountAmount) || 0);
  const pointsDiscount = toNum(existing.pointsDiscount);
  const grandTotal = Math.max(
    0,
    r2(subtotal + gstAmount - discountAmount - pointsDiscount)
  );
  const paymentMode = String(input.paymentMode || existing.paymentMode);
  const paidAmount =
    input.paidAmount !== undefined
      ? Math.min(grandTotal, Math.max(0, Number(input.paidAmount) || 0))
      : paymentMode === "CREDIT"
      ? Math.min(grandTotal, toNum(existing.paidAmount))
      : grandTotal;

  const oldDue = Math.max(
    0,
    r2(toNum(existing.grandTotal) - toNum(existing.paidAmount))
  );
  const newDue = Math.max(0, r2(grandTotal - paidAmount));
  const status =
    newDue <= 0.01 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";

  // Reconcile Udhaar balance
  if (existing.customerId && oldDue > 0) {
    await tx.customer.update({
      where: { id: existing.customerId },
      data: { udhaarBalance: { decrement: oldDue } },
    });
  }
  if (nextCustomer?.id && newDue > 0) {
    await tx.customer.update({
      where: { id: nextCustomer.id },
      data: { udhaarBalance: { increment: newDue } },
    });
  }

  // Reconcile earned reward points
  const rewardSettings = await getOrCreateRewardSettings(tx);
  const nextPointsEarned =
    nextCustomer?.category === "REGULAR"
      ? calculateEarnedPoints(grandTotal, rewardSettings)
      : 0;

  if (existing.customerId === nextCustomer?.id) {
    if (nextCustomer?.category === "REGULAR") {
      const ptsDiff = nextPointsEarned - existing.pointsEarned;
      if (ptsDiff !== 0) {
        await recordRewardTransaction(tx, {
          customerId: nextCustomer.id,
          type: "ADJUST",
          points: ptsDiff,
          reason: `Adjusted earned points after editing ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          expiresAt:
            ptsDiff > 0
              ? calculateExpiryDate(new Date(), rewardSettings.expiryMonths)
              : null,
          createdById: actor.id,
          createdByName: actor.name || "Admin",
        });
      }
    }
  } else {
    if (existing.customerId && existing.pointsEarned > 0) {
      await recordRewardTransaction(tx, {
        customerId: existing.customerId,
        type: "ADJUST",
        points: -existing.pointsEarned,
        reason: `Reversed points (customer changed on ${existing.invoiceNumber})`,
        relatedSaleId: existing.id,
        createdById: actor.id,
        createdByName: actor.name || "Admin",
      });
    }
    if (nextCustomer?.category === "REGULAR" && nextPointsEarned > 0) {
      await recordRewardTransaction(tx, {
        customerId: nextCustomer.id,
        type: "EARN",
        points: nextPointsEarned,
        reason: `Earned on edited invoice ${existing.invoiceNumber}`,
        relatedSaleId: existing.id,
        expiresAt: calculateExpiryDate(new Date(), rewardSettings.expiryMonths),
        createdById: actor.id,
        createdByName: actor.name || "Admin",
      });
    }
  }

  await tx.saleItem.deleteMany({ where: { saleId: existing.id } });

  const updated = await tx.sale.update({
    where: { id: existing.id },
    data: {
      customerId: nextCustomer?.id ?? null,
      customerName:
        nextCustomer?.name || input.customerName || existing.customerName,
      customerPhone:
        nextCustomer?.phone ??
        (input.customerPhone !== undefined
          ? input.customerPhone
          : existing.customerPhone),
      paymentMode,
      subtotal: r2(subtotal),
      discountAmount,
      gstAmount: r2(gstAmount),
      grandTotal,
      paidAmount,
      pointsEarned: nextPointsEarned,
      status,
      notes:
        input.notes !== undefined
          ? input.notes?.trim() || null
          : existing.notes,
      ...(input.createdAt && !Number.isNaN(Date.parse(input.createdAt))
        ? { createdAt: new Date(input.createdAt) }
        : {}),
      items: { create: newLines },
    },
    include: { items: true },
  });

  await logAudit({
    userId: actor.id,
    userName: actor.name,
    action: "SALE_EDIT",
    entity: "Sale",
    entityId: updated.id,
    details: JSON.stringify({
      invoiceNumber: updated.invoiceNumber,
      before: {
        customerName: existing.customerName,
        grandTotal: toNum(existing.grandTotal),
        paidAmount: toNum(existing.paidAmount),
        itemCount: existing.items.length,
      },
      after: {
        customerName: updated.customerName,
        grandTotal: toNum(updated.grandTotal),
        paidAmount: toNum(updated.paidAmount),
        itemCount: updated.items.length,
      },
    }),
  });

  return serializeDecimals(updated);
}

export async function softDeleteInvoiceTx(
  tx: Prisma.TransactionClient,
  saleId: string,
  reason: string,
  actor: ActorInfo
) {
  const existing = await tx.sale.findUniqueOrThrow({
    where: { id: saleId },
    include: { items: true },
  });
  if (existing.deletedAt) {
    throw new Error("Invoice is already deleted.");
  }

  if (existing.status !== "VOID") {
    for (const item of existing.items) {
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: "ADJUST",
          quantity: item.quantity,
          reason: `Deleted ${existing.invoiceNumber}: ${reason}`,
          reference: existing.invoiceNumber,
          userId: actor.id,
        },
      });
    }

    const unpaid = Math.max(
      0,
      r2(toNum(existing.grandTotal) - toNum(existing.paidAmount))
    );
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
          reason: `Reversed earned points for deleted invoice ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          createdById: actor.id,
          createdByName: actor.name || "Admin",
        });
      }
      if (existing.pointsRedeemed > 0) {
        await recordRewardTransaction(tx, {
          customerId: existing.customerId,
          type: "ADJUST",
          points: existing.pointsRedeemed,
          reason: `Restored redeemed points for deleted invoice ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          expiresAt: calculateExpiryDate(new Date(), rewardSettings.expiryMonths),
          createdById: actor.id,
          createdByName: actor.name || "Admin",
        });
      }
    }
  }

  const deleted = await tx.sale.update({
    where: { id: existing.id },
    data: {
      deletedAt: new Date(),
      deletedById: actor.id,
      deleteReason: reason,
    },
    include: { items: true },
  });

  await logAudit({
    userId: actor.id,
    userName: actor.name,
    action: "SALE_DELETE",
    entity: "Sale",
    entityId: deleted.id,
    details: JSON.stringify({
      invoiceNumber: deleted.invoiceNumber,
      grandTotal: toNum(deleted.grandTotal),
      reason,
    }),
  });

  return serializeDecimals(deleted);
}

export async function restoreInvoiceTx(
  tx: Prisma.TransactionClient,
  saleId: string,
  actor: ActorInfo
) {
  const existing = await tx.sale.findUniqueOrThrow({
    where: { id: saleId },
    include: { items: true },
  });
  if (!existing.deletedAt) {
    throw new Error("Invoice is not deleted.");
  }

  if (existing.status !== "VOID") {
    for (const item of existing.items) {
      const qty = toNum(item.quantity);
      const avail = await getTxProductStock(tx, item.productId);
      if (avail < qty) {
        throw new Error(
          `Cannot restore ${existing.invoiceNumber}: insufficient stock for ${item.productName} (Available: ${avail})`
        );
      }
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: "OUT",
          quantity: -qty,
          reason: `Restored ${existing.invoiceNumber}`,
          reference: existing.invoiceNumber,
          userId: actor.id,
        },
      });
    }

    const unpaid = Math.max(
      0,
      r2(toNum(existing.grandTotal) - toNum(existing.paidAmount))
    );
    if (unpaid > 0 && existing.customerId) {
      await tx.customer.update({
        where: { id: existing.customerId },
        data: { udhaarBalance: { increment: unpaid } },
      });
    }

    if (existing.customerId) {
      const rewardSettings = await getOrCreateRewardSettings(tx);
      if (existing.pointsEarned > 0) {
        await recordRewardTransaction(tx, {
          customerId: existing.customerId,
          type: "EARN",
          points: existing.pointsEarned,
          reason: `Re-credited earned points on restored invoice ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          expiresAt: calculateExpiryDate(new Date(), rewardSettings.expiryMonths),
          createdById: actor.id,
          createdByName: actor.name || "Admin",
        });
      }
      if (existing.pointsRedeemed > 0) {
        await recordRewardTransaction(tx, {
          customerId: existing.customerId,
          type: "REDEEM",
          points: -existing.pointsRedeemed,
          reason: `Re-applied redeemed points on restored invoice ${existing.invoiceNumber}`,
          relatedSaleId: existing.id,
          createdById: actor.id,
          createdByName: actor.name || "Admin",
        });
      }
    }
  }

  const restored = await tx.sale.update({
    where: { id: existing.id },
    data: {
      deletedAt: null,
      deletedById: null,
      deleteReason: null,
    },
    include: { items: true },
  });

  await logAudit({
    userId: actor.id,
    userName: actor.name,
    action: "SALE_RESTORE",
    entity: "Sale",
    entityId: restored.id,
    details: `Restored invoice ${restored.invoiceNumber}`,
  });

  return serializeDecimals(restored);
}

export async function voidInvoiceTx(
  tx: Prisma.TransactionClient,
  saleId: string,
  reason: string,
  actor: ActorInfo
) {
  const existing = await tx.sale.findUniqueOrThrow({
    where: { id: saleId },
    include: { items: true },
  });
  if (existing.deletedAt) {
    throw new Error("Cannot void a deleted invoice.");
  }
  if (existing.status === "VOID") {
    throw new Error("Sale is already voided.");
  }

  for (const item of existing.items) {
    await tx.stockMovement.create({
      data: {
        productId: item.productId,
        type: "ADJUST",
        quantity: item.quantity,
        reason: `Void ${existing.invoiceNumber}: ${reason}`,
        reference: existing.invoiceNumber,
        userId: actor.id,
      },
    });
  }

  const unpaid = Math.max(
    0,
    r2(toNum(existing.grandTotal) - toNum(existing.paidAmount))
  );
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
        createdById: actor.id,
        createdByName: actor.name || "Admin",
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
        createdById: actor.id,
        createdByName: actor.name || "Admin",
      });
    }
  }

  const voided = await tx.sale.update({
    where: { id: existing.id },
    data: { status: "VOID", voidReason: reason },
    include: { items: true },
  });

  await logAudit({
    userId: actor.id,
    userName: actor.name,
    action: "INVOICE_VOID",
    entity: "Sale",
    entityId: voided.id,
    details: `Voided ${voided.invoiceNumber} (₹${toNum(
      voided.grandTotal
    )}) — Reason: ${reason}`,
  });

  return serializeDecimals(voided);
}
