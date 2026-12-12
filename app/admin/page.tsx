import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  Boxes,
  Clock,
  IndianRupee,
  Package,
  ShoppingCart,
  SlidersHorizontal,
} from "lucide-react";
import { DashboardCharts } from "@/components/admin/DashboardCharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { computeEffectiveStatus, formatQuotationCode } from "@/lib/quotation";
import { getStockMap } from "@/lib/stock";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [
    sales,
    products,
    stockMap,
    recentMovements,
    openQuotations,
    pendingReceiptsCount,
    earnedMonthAgg,
    redeemedMonthAgg,
    pendingRedeemAgg,
    recentReceipts,
  ] = await Promise.all([
      prisma.sale.findMany({
        where: { deletedAt: null, status: { not: "VOID" } },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      getStockMap(),
      prisma.stockMovement.findMany({
        where: { isCancelled: false },
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          product: { select: { name: true, sku: true, unit: true } },
          user: { select: { name: true } },
        },
      }),
      prisma.quotation.findMany({
        where: {
          isSuperseded: false,
          status: { in: ["DRAFT", "SENT", "PARTIALLY_BILLED"] },
        },
        include: { items: { select: { quantity: true, billedQty: true } } },
        orderBy: { validUntil: "asc" },
      }),
      prisma.purchaseReceipt.count({ where: { status: "PENDING" } }),
      prisma.rewardTransaction.aggregate({
        where: {
          type: "EARN",
          createdAt: { gte: monthStart },
        },
        _sum: { points: true },
      }),
      prisma.rewardTransaction.aggregate({
        where: {
          type: "REDEEM",
          createdAt: { gte: monthStart },
        },
        _sum: { points: true },
      }),
      prisma.rewardRedemption.aggregate({
        where: { status: "PENDING" },
        _count: { id: true },
        _sum: { points: true },
      }),
      prisma.purchaseReceipt.findMany({
        where: { status: { not: "WITHDRAWN" } },
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
        },
      }),
    ]);

  const pointsIssuedThisMonth = earnedMonthAgg._sum.points ?? 0;
  const pointsRedeemedThisMonth = Math.abs(redeemedMonthAgg._sum.points ?? 0);
  const pendingRedeemCount = pendingRedeemAgg._count.id;
  const pendingRedeemPoints = pendingRedeemAgg._sum.points ?? 0;

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const threeDaysOut = new Date(now.getTime() + 3 * 86400000)
    .toISOString()
    .slice(0, 10);

  const serializedOpenQuotes = serializeDecimals(openQuotations);

  const followUpsDueToday = serializedOpenQuotes.filter((q) => {
    const eff = computeEffectiveStatus(q, now);
    if (eff === "ACCEPTED" || eff === "REJECTED" || eff === "EXPIRED") {
      return false;
    }
    return q.followUpDate && q.followUpDate.toISOString().slice(0, 10) <= todayStr;
  });

  const expiringIn3Days = serializedOpenQuotes.filter((q) => {
    const eff = computeEffectiveStatus(q, now);
    if (eff === "ACCEPTED" || eff === "REJECTED" || eff === "EXPIRED") {
      return false;
    }
    const vStr = q.validUntil.toISOString().slice(0, 10);
    return vStr >= todayStr && vStr <= threeDaysOut;
  });

  const enrichedProducts = products.map((p) => ({
    ...p,
    minStockLevel: toNum(p.minStockLevel),
    purchasePrice: toNum(p.purchasePrice),
    sellingPrice: toNum(p.sellingPrice),
    stockQty: stockMap[p.id] ?? 0,
  }));

  const todayInvoices = sales.filter(
    (s) => s.createdAt.toISOString().slice(0, 10) === todayStr
  );
  const todaySales = todayInvoices.reduce((sum, s) => sum + toNum(s.grandTotal), 0);

  const lowStock = enrichedProducts
    .filter((p) => p.stockQty <= p.minStockLevel)
    .sort((a, b) => a.stockQty - b.stockQty);

  const stockValuation = enrichedProducts.reduce(
    (sum, p) => sum + Math.max(0, p.stockQty) * p.purchasePrice,
    0
  );

  // Build exact 7-day window (6 days ago -> today)
  const dayBuckets = new Map<
    string,
    { date: string; sales: number; profit: number }
  >();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });
    dayBuckets.set(iso, { date: label, sales: 0, profit: 0 });
  }

  for (const s of sales) {
    const iso = s.createdAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(iso);
    if (!bucket) continue;
    const invProfit = s.items.reduce(
      (ls, it) => ls + (toNum(it.unitPrice) - toNum(it.purchasePrice)) * toNum(it.quantity),
      0
    );
    bucket.sales = Math.round((bucket.sales + toNum(s.grandTotal)) * 100) / 100;
    bucket.profit = Math.round((bucket.profit + invProfit) * 100) / 100;
  }

  const last7DaysData = Array.from(dayBuckets.values());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Real-time POS sales, stock valuation, low-stock alerts, and inventory movements
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/pos">
            <Button variant="accent">
              <ShoppingCart className="w-4 h-4" />
              <span>Billing (POS)</span>
            </Button>
          </Link>
          <Link href="/admin/inventory">
            <Button variant="outline">
              <Package className="w-4 h-4" />
              <span>Inventory</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Products</p>
              <p className="font-heading text-2xl font-bold text-slate-900 mt-1">
                {products.length}
              </p>
              <p className="text-[11px] text-slate-400">Active SKUs</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Total Stock Value
              </p>
              <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                {formatINR(stockValuation)}
              </p>
              <p className="text-[11px] text-slate-400">At purchase cost</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Today&apos;s Sales
              </p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                {formatINR(todaySales)}
              </p>
              <p className="text-[11px] text-slate-400">
                {todayInvoices.length} bills today
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Low-Stock Items
              </p>
              <p className="font-heading text-2xl font-bold text-red-600 mt-1">
                {lowStock.length}
              </p>
              <p className="text-[11px] text-slate-400">
                At or below min level
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Last 7 Days Sales + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <DashboardCharts data={last7DaysData} title="Last 7 Days Sales" />
        </div>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Low Stock Alerts</CardTitle>
            <Link
              href="/admin/inventory"
              className="text-xs font-semibold text-primary-800 hover:underline"
            >
              View All →
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item / SKU</TableHead>
                  <TableHead className="text-right">Min</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStock.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-center text-slate-400 py-8"
                    >
                      All products are well stocked!
                    </TableCell>
                  </TableRow>
                ) : (
                  lowStock.slice(0, 8).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-slate-900">
                        {item.name}
                        <div className="text-[11px] text-slate-400 font-mono">
                          {item.sku}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-500">
                        {item.minStockLevel} {item.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={item.stockQty <= 0 ? "danger" : "warning"}>
                          {item.stockQty} {item.unit}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Rewards Program Overview Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/admin/rewards" className="block">
          <Card className="hover:border-amber-400 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Pending Receipt Reviews
                </p>
                <p className="font-heading text-2xl font-bold text-amber-600 mt-1">
                  {pendingReceiptsCount}
                </p>
                <p className="text-[11px] text-slate-400">
                  Click to review uploaded bills
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/rewards" className="block">
          <Card className="hover:border-emerald-400 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Points Issued This Month
                </p>
                <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                  +{pointsIssuedThisMonth}
                </p>
                <p className="text-[11px] text-slate-400">
                  Approved receipts &amp; POS earn
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/rewards" className="block">
          <Card className="hover:border-primary-400 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Points Redeemed This Month
                </p>
                <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                  {pointsRedeemedThisMonth}
                </p>
                <p className="text-[11px] text-slate-400">
                  Redeemed against POS invoices
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/rewards/redeem" className="block">
          <Card className="hover:border-accent-400 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Pending Redeem Requests
                </p>
                <p className="font-heading text-2xl font-bold text-accent-600 mt-1">
                  {pendingRedeemCount}
                </p>
                <p className="text-[11px] text-slate-400">
                  {pendingRedeemPoints} pts awaiting review
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Customer Receipts (Live Sync from Customer Uploads) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Customer Uploaded Receipts</CardTitle>
          <Link
            href="/admin/rewards"
            className="text-xs font-semibold text-primary-800 hover:underline"
          >
            Open Rewards Queue →
          </Link>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Bill #</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead className="text-right">Bill Amount</TableHead>
                <TableHead className="text-right">Points</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentReceipts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-slate-400 py-6">
                    No customer receipts uploaded yet.
                  </TableCell>
                </TableRow>
              ) : (
                recentReceipts.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs">
                      <Link
                        href={`/admin/customers/${r.customer.id}`}
                        className="font-semibold text-primary-900 hover:underline"
                      >
                        {r.customer.name}
                      </Link>
                      <div className="text-[11px] text-slate-400">{r.customer.phone}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.billNumber}</TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(toNum(r.claimedAmount))}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700">
                      {r.pointsAwarded ? `+${r.pointsAwarded} pts` : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.status === "APPROVED"
                            ? "success"
                            : r.status === "REJECTED"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <a
                        href={r.imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-primary-800 hover:underline"
                      >
                        View Image
                      </a>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Quotation Automation Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Follow-ups due today ({followUpsDueToday.length})</CardTitle>
            <Link
              href="/admin/quotations"
              className="text-xs font-semibold text-primary-800 hover:underline"
            >
              All Quotations →
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {followUpsDueToday.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-center text-slate-400 py-6"
                    >
                      No quotation follow-ups due today.
                    </TableCell>
                  </TableRow>
                ) : (
                  followUpsDueToday.slice(0, 5).map((q) => (
                    <TableRow key={q.id}>
                      <TableCell>
                        <Link
                          href={`/admin/quotations/${q.id}`}
                          className="font-semibold text-primary-900 hover:underline"
                        >
                          {formatQuotationCode(q.quotationNumber, q.revisionNo)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs">
                        {q.customerName}
                        <div className="text-[11px] text-slate-400">
                          {q.customerPhone ?? ""}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatINR(toNum(q.grandTotal))}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>
              Quotations expiring in 3 days ({expiringIn3Days.length})
            </CardTitle>
            <Link
              href="/admin/quotations"
              className="text-xs font-semibold text-primary-800 hover:underline"
            >
              All Quotations →
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Valid Until</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiringIn3Days.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-center text-slate-400 py-6"
                    >
                      No quotations expiring in the next 3 days.
                    </TableCell>
                  </TableRow>
                ) : (
                  expiringIn3Days.slice(0, 5).map((q) => (
                    <TableRow key={q.id}>
                      <TableCell>
                        <Link
                          href={`/admin/quotations/${q.id}`}
                          className="font-semibold text-primary-900 hover:underline"
                        >
                          {formatQuotationCode(q.quotationNumber, q.revisionNo)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs">
                        {q.customerName}
                        <div className="text-[11px] text-slate-400">
                          {formatINR(toNum(q.grandTotal))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="warning">
                          {q.validUntil.toLocaleDateString("en-IN")}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Recent Stock Movements Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Stock Movements</CardTitle>
          <Link
            href="/admin/stock-ledger"
            className="text-xs font-semibold text-primary-800 hover:underline"
          >
            Full Stock Ledger →
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Reference</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentMovements.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center text-slate-400 py-8"
                  >
                    No stock movements recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                recentMovements.map((m) => {
                  const badgeVariant =
                    m.type === "IN"
                      ? "success"
                      : m.type === "OUT"
                      ? "danger"
                      : "warning";
                  const mQty = toNum(m.quantity);
                  const signedQty =
                    mQty > 0 ? `+${mQty}` : `${mQty}`;

                  return (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {m.createdAt.toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900">
                          {m.product.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {m.product.sku}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={badgeVariant}>
                          <span className="inline-flex items-center gap-1">
                            {m.type === "IN" ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : m.type === "OUT" ? (
                              <ArrowUpRight className="w-3 h-3" />
                            ) : (
                              <SlidersHorizontal className="w-3 h-3" />
                            )}
                            {m.type}
                          </span>
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            mQty > 0
                              ? "text-emerald-700"
                              : mQty < 0
                              ? "text-rose-700"
                              : "text-slate-600"
                          }
                        >
                          {signedQty} {m.product.unit}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {m.reason || "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {m.reference || "—"}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
