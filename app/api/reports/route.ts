import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { getStockMap } from "@/lib/stock";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from")?.trim() || "";
  const to = searchParams.get("to")?.trim() || "";

  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (from) createdAtFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) createdAtFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const saleWhere = {
    status: { not: "VOID" },
    ...(from || to ? { createdAt: createdAtFilter } : {}),
  };
  const expenseWhere = from || to ? { expenseDate: createdAtFilter } : {};
  const purchaseWhere = from || to ? { purchaseDate: createdAtFilter } : {};

  const [sales, products, stockMap, expenses, purchases] = await Promise.all([
    prisma.sale.findMany({
      where: saleWhere,
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      include: { category: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    getStockMap(),
    prisma.expense.findMany({
      where: expenseWhere,
      select: { amount: true },
    }),
    prisma.purchase.findMany({
      where: purchaseWhere,
      include: {
        supplier: { select: { name: true } },
        items: {
          include: {
            product: { select: { name: true, unit: true } },
          },
        },
      },
      orderBy: { purchaseDate: "desc" },
    }),
  ]);

  let totalSales = 0;
  let totalTaxable = 0;
  let totalGst = 0;
  let totalProfit = 0;

  const dailyMap = new Map<
    string,
    { date: string; sales: number; profit: number }
  >();
  const monthlyMap = new Map<
    string,
    { date: string; sales: number; profit: number }
  >();
  const topMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      quantity: number;
      unit: string;
      revenue: number;
      profit: number;
    }
  >();
  const soldProductIds = new Set<string>();

  for (const s of [...sales].reverse()) {
    const sGrand = toNum(s.grandTotal);
    const sSub = toNum(s.subtotal);
    const sGst = toNum(s.gstAmount);
    totalSales += sGrand;
    totalTaxable += sSub;
    totalGst += sGst;

    let invProfit = 0;
    for (const it of s.items) {
      soldProductIds.add(it.productId);
      const itQty = toNum(it.quantity);
      const itemProfit = (toNum(it.unitPrice) - toNum(it.purchasePrice)) * itQty;
      invProfit += itemProfit;

      const curTop = topMap.get(it.productId) ?? {
        productId: it.productId,
        productName: it.productName,
        quantity: 0,
        unit: it.unit,
        revenue: 0,
        profit: 0,
      };
      curTop.quantity = Math.round((curTop.quantity + itQty) * 100) / 100;
      curTop.revenue = Math.round((curTop.revenue + toNum(it.lineTotal)) * 100) / 100;
      curTop.profit = Math.round((curTop.profit + itemProfit) * 100) / 100;
      topMap.set(it.productId, curTop);
    }

    totalProfit += invProfit;

    const dateKey = s.createdAt.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });
    const curDay = dailyMap.get(dateKey) ?? { date: dateKey, sales: 0, profit: 0 };
    curDay.sales = Math.round((curDay.sales + sGrand) * 100) / 100;
    curDay.profit = Math.round((curDay.profit + invProfit) * 100) / 100;
    dailyMap.set(dateKey, curDay);

    const monthKey = s.createdAt.toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });
    const curMonth = monthlyMap.get(monthKey) ?? {
      date: monthKey,
      sales: 0,
      profit: 0,
    };
    curMonth.sales = Math.round((curMonth.sales + sGrand) * 100) / 100;
    curMonth.profit = Math.round((curMonth.profit + invProfit) * 100) / 100;
    monthlyMap.set(monthKey, curMonth);
  }

  let stockValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  const deadStockList: {
    id: string;
    name: string;
    sku: string;
    stockQty: number;
    unit: string;
    valuation: number;
  }[] = [];
  const lowStockList: {
    id: string;
    name: string;
    sku: string;
    stockQty: number;
    minStockLevel: number;
    unit: string;
    purchasePrice: number;
    valuation: number;
  }[] = [];
  const stockValuationRows: {
    id: string;
    name: string;
    sku: string;
    categoryName: string;
    stockQty: number;
    unit: string;
    purchasePrice: number;
    valuation: number;
  }[] = [];

  for (const p of products) {
    const qty = Math.round((stockMap[p.id] ?? 0) * 100) / 100;
    const pPurchase = toNum(p.purchasePrice);
    const pMin = toNum(p.minStockLevel);
    const val = Math.round(Math.max(0, qty) * pPurchase * 100) / 100;
    stockValuation += val;

    stockValuationRows.push({
      id: p.id,
      name: p.name,
      sku: p.sku,
      categoryName: p.category?.name ?? "—",
      stockQty: qty,
      unit: p.unit,
      purchasePrice: pPurchase,
      valuation: val,
    });

    if (qty <= 0) outOfStockCount += 1;
    else if (qty <= pMin) lowStockCount += 1;

    if (qty <= pMin) {
      lowStockList.push({
        id: p.id,
        name: p.name,
        sku: p.sku,
        stockQty: qty,
        minStockLevel: pMin,
        unit: p.unit,
        purchasePrice: pPurchase,
        valuation: val,
      });
    }

    if (qty > 0 && !soldProductIds.has(p.id)) {
      deadStockList.push({
        id: p.id,
        name: p.name,
        sku: p.sku,
        stockQty: qty,
        unit: p.unit,
        valuation: val,
      });
    }
  }

  deadStockList.sort((a, b) => b.valuation - a.valuation);
  lowStockList.sort((a, b) => a.stockQty - b.stockQty);
  stockValuationRows.sort((a, b) => b.valuation - a.valuation);

  const cgst = Math.round((totalGst / 2) * 100) / 100;
  const sgst = Math.round((totalGst / 2) * 100) / 100;
  const grossProfit = Math.round(totalProfit * 100) / 100;
  const totalExpenses =
    Math.round(expenses.reduce((sum, e) => sum + toNum(e.amount), 0) * 100) / 100;
  const netProfit = Math.round((grossProfit - totalExpenses) * 100) / 100;

  return NextResponse.json({
    summary: {
      totalSales: Math.round(totalSales * 100) / 100,
      totalTaxable: Math.round(totalTaxable * 100) / 100,
      totalGst: Math.round(totalGst * 100) / 100,
      cgst,
      sgst,
      grossProfit,
      totalExpenses,
      totalProfit: netProfit,
      invoiceCount: sales.length,
      stockValuation: Math.round(stockValuation * 100) / 100,
      lowStockCount,
      outOfStockCount,
    },
    dailySeries: Array.from(dailyMap.values()),
    monthlySeries: Array.from(monthlyMap.values()),
    topProducts: Array.from(topMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10),
    deadStock: deadStockList.slice(0, 25),
    lowStock: lowStockList,
    stockValuationRows,
    purchases: serializeDecimals(purchases),
    invoices: serializeDecimals(sales),
    customerRewards: await (async () => {
      const rewardTxWhere = from || to ? { createdAt: createdAtFilter } : {};
      const regularCusts = await prisma.customer.findMany({
        where: { category: "REGULAR" },
        include: {
          rewardAccount: true,
          rewardTransactions: {
            where: rewardTxWhere,
            select: { type: true, points: true },
          },
          purchaseReceipts: {
            select: { status: true },
          },
        },
        orderBy: { name: "asc" },
      });

      return regularCusts.map((c) => {
        let earnedInRange = 0;
        let redeemedInRange = 0;
        let expiredInRange = 0;
        for (const rt of c.rewardTransactions) {
          if (rt.type === "EARN" || (rt.type === "ADJUST" && rt.points > 0)) {
            earnedInRange += rt.points;
          } else if (rt.type === "REDEEM") {
            redeemedInRange += Math.abs(rt.points);
          } else if (rt.type === "EXPIRE") {
            expiredInRange += Math.abs(rt.points);
          }
        }
        return {
          id: c.id,
          name: c.name,
          phone: c.phone,
          pointsBalance: c.rewardAccount?.pointsBalance ?? 0,
          lifetimePoints: c.rewardAccount?.lifetimePoints ?? 0,
          earnedInRange,
          redeemedInRange,
          expiredInRange,
          approvedReceipts: c.purchaseReceipts.filter(
            (r) => r.status === "APPROVED"
          ).length,
          pendingReceipts: c.purchaseReceipts.filter(
            (r) => r.status === "PENDING"
          ).length,
        };
      });
    })(),
  });
}
