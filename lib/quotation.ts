import { formatINR } from "@/lib/utils";

export interface QuotationLineInput {
  brand: string;
  quantity: number;
  rate: number;
  purchasePriceSnapshot?: number;
  discountPercent?: number;
  gstPercent?: number;
}

export interface CalculatedLineItem {
  gross: number;
  discountAmount: number;
  taxable: number;
  gstAmount: number;
  lineTotal: number;
  netRate: number;
  isBelowCost: boolean;
  marginPercent: number | null;
}

export interface GstSlabBreakup {
  gstPercent: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  totalGst: number;
}

export interface BrandGroupSubtotal<T> {
  brand: string;
  items: { item: T; index: number; calc: CalculatedLineItem }[];
  subtotal: number;
  discountTotal: number;
  gstTotal: number;
  total: number;
}

export interface QuotationTotalsResult<T extends QuotationLineInput> {
  subtotal: number;
  discountTotal: number;
  taxableTotal: number;
  gstTotal: number;
  cgst: number;
  sgst: number;
  gstBreakup: GstSlabBreakup[];
  transportCharges: number;
  otherCharges: number;
  preRoundTotal: number;
  roundOff: number;
  grandTotal: number;
  brandGroups: BrandGroupSubtotal<T>[];
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateLineItem(
  input: QuotationLineInput
): CalculatedLineItem {
  const qty = Math.max(0, Number(input.quantity) || 0);
  const rate = Math.max(0, Number(input.rate) || 0);
  const discPct = Math.min(100, Math.max(0, Number(input.discountPercent) || 0));
  const gstPct = Math.max(0, Number(input.gstPercent) || 0);
  const cost = Math.max(0, Number(input.purchasePriceSnapshot) || 0);

  const gross = round2(qty * rate);
  const discountAmount = round2(gross * (discPct / 100));
  const taxable = round2(Math.max(0, gross - discountAmount));
  const gstAmount = round2(taxable * (gstPct / 100));
  const lineTotal = round2(taxable + gstAmount);

  const netRate = qty > 0 ? round2(taxable / qty) : round2(rate * (1 - discPct / 100));
  const isBelowCost = cost > 0 && netRate < cost;
  const marginPercent =
    netRate > 0 && cost > 0
      ? round2(((netRate - cost) / netRate) * 100)
      : cost === 0 && netRate > 0
      ? 100
      : null;

  return {
    gross,
    discountAmount,
    taxable,
    gstAmount,
    lineTotal,
    netRate,
    isBelowCost,
    marginPercent,
  };
}

export function calculateQuotationTotals<T extends QuotationLineInput>(
  items: T[],
  transportChargesInput = 0,
  otherChargesInput = 0
): QuotationTotalsResult<T> {
  const transportCharges = round2(Math.max(0, Number(transportChargesInput) || 0));
  const otherCharges = round2(Math.max(0, Number(otherChargesInput) || 0));

  let subtotal = 0;
  let discountTotal = 0;
  let taxableTotal = 0;
  let gstTotal = 0;

  const slabMap = new Map<
    number,
    { gstPercent: number; taxableAmount: number; totalGst: number }
  >();
  const brandMap = new Map<string, BrandGroupSubtotal<T>>();

  items.forEach((item, index) => {
    const calc = calculateLineItem(item);
    const gstPct = Math.max(0, Number(item.gstPercent) || 0);
    const brandName = (item.brand || "General").trim() || "General";

    subtotal += calc.gross;
    discountTotal += calc.discountAmount;
    taxableTotal += calc.taxable;
    gstTotal += calc.gstAmount;

    const slab = slabMap.get(gstPct) ?? {
      gstPercent: gstPct,
      taxableAmount: 0,
      totalGst: 0,
    };
    slab.taxableAmount = round2(slab.taxableAmount + calc.taxable);
    slab.totalGst = round2(slab.totalGst + calc.gstAmount);
    slabMap.set(gstPct, slab);

    const group = brandMap.get(brandName) ?? {
      brand: brandName,
      items: [],
      subtotal: 0,
      discountTotal: 0,
      gstTotal: 0,
      total: 0,
    };
    group.items.push({ item, index, calc });
    group.subtotal = round2(group.subtotal + calc.gross);
    group.discountTotal = round2(group.discountTotal + calc.discountAmount);
    group.gstTotal = round2(group.gstTotal + calc.gstAmount);
    group.total = round2(group.total + calc.lineTotal);
    brandMap.set(brandName, group);
  });

  subtotal = round2(subtotal);
  discountTotal = round2(discountTotal);
  taxableTotal = round2(taxableTotal);
  gstTotal = round2(gstTotal);
  const cgst = round2(gstTotal / 2);
  const sgst = round2(gstTotal - cgst);

  const gstBreakup: GstSlabBreakup[] = Array.from(slabMap.values())
    .sort((a, b) => a.gstPercent - b.gstPercent)
    .map((s) => {
      const half = round2(s.totalGst / 2);
      return {
        gstPercent: s.gstPercent,
        taxableAmount: s.taxableAmount,
        cgst: half,
        sgst: round2(s.totalGst - half),
        totalGst: s.totalGst,
      };
    });

  const preRoundTotal = round2(
    taxableTotal + gstTotal + transportCharges + otherCharges
  );
  const grandTotal = Math.round(preRoundTotal);
  const roundOff = round2(grandTotal - preRoundTotal);

  return {
    subtotal,
    discountTotal,
    taxableTotal,
    gstTotal,
    cgst,
    sgst,
    gstBreakup,
    transportCharges,
    otherCharges,
    preRoundTotal,
    roundOff,
    grandTotal,
    brandGroups: Array.from(brandMap.values()),
  };
}

export function computeEffectiveStatus(
  q: {
    status: string;
    validUntil: string | Date;
    items?: { quantity: number | { toString(): string }; billedQty: number | { toString(): string } }[];
  },
  now: Date = new Date()
): string {
  const raw = q.status || "DRAFT";
  if (raw === "ACCEPTED" || raw === "REJECTED") {
    return raw;
  }
  const allBilled =
    Array.isArray(q.items) &&
    q.items.length > 0 &&
    q.items.every((it) => Number(it.billedQty) >= Number(it.quantity));
  if (allBilled) {
    return "ACCEPTED";
  }

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const validDate = new Date(q.validUntil);
  validDate.setHours(23, 59, 59, 999);

  if (validDate < startOfToday) {
    return "EXPIRED";
  }
  return raw;
}

export function formatQuotationCode(
  quotationNumber: string,
  revisionNo: number
): string {
  if (/-R\d+$/.test(quotationNumber)) return quotationNumber;
  return revisionNo > 0
    ? `${quotationNumber}-R${revisionNo}`
    : quotationNumber;
}

export function buildQuotationWhatsAppUrl(
  q: {
    quotationNumber: string;
    revisionNo?: number;
    grandTotal: number;
    validUntil: string | Date;
    customerName: string;
    customerPhone?: string | null;
    brand?: string | null;
  },
  shopName: string,
  groupQuotations?: {
    quotationNumber: string;
    revisionNo?: number;
    brand?: string | null;
    grandTotal: number;
    validUntil: string | Date;
  }[]
): string {
  const validStr = new Date(q.validUntil).toLocaleDateString("en-IN");
  const code = formatQuotationCode(q.quotationNumber, q.revisionNo ?? 0);

  let text = "";
  if (groupQuotations && groupQuotations.length > 1) {
    const lines = groupQuotations.map(
      (g) =>
        `• ${formatQuotationCode(g.quotationNumber, g.revisionNo ?? 0)} (${
          g.brand || "General"
        }): ${formatINR(g.grandTotal)}`
    );
    const totalAll = groupQuotations.reduce((s, g) => s + g.grandTotal, 0);
    text = [
      `*${shopName}* — Quotations for ${q.customerName}`,
      ...lines,
      `Combined Total: *${formatINR(totalAll)}*`,
      `Valid Until: ${validStr}`,
    ].join("\n");
  } else {
    text = [
      `*${shopName}*`,
      `Quotation: *${code}*${q.brand ? ` (${q.brand})` : ""}`,
      `Customer: ${q.customerName}`,
      `Total: *${formatINR(q.grandTotal)}*`,
      `Valid Until: ${validStr}`,
      `Thank you for your business!`,
    ].join("\n");
  }

  const rawDigits = (q.customerPhone ?? "").replace(/\D/g, "");
  const cleanPhone =
    rawDigits.length === 10
      ? `91${rawDigits}`
      : rawDigits.length > 10
      ? rawDigits
      : "";
  const encoded = encodeURIComponent(text);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
