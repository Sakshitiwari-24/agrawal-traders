"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  IndianRupee,
  Package,
  Printer,
  Receipt,
  TrendingUp,
} from "lucide-react";
import {
  DashboardCharts,
  type DailySalesPoint,
} from "@/components/admin/DashboardCharts";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface ReportSummary {
  totalSales: number;
  totalTaxable: number;
  totalGst: number;
  cgst: number;
  sgst: number;
  grossProfit?: number;
  totalExpenses?: number;
  totalProfit: number;
  invoiceCount: number;
  stockValuation: number;
  lowStockCount: number;
  outOfStockCount: number;
}

interface TopProductRow {
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  revenue: number;
  profit: number;
}

interface ValuationRow {
  id: string;
  name: string;
  sku: string;
  categoryName: string;
  stockQty: number;
  unit: string;
  purchasePrice: number;
  valuation: number;
}

interface LowStockRow {
  id: string;
  name: string;
  sku: string;
  stockQty: number;
  minStockLevel: number;
  unit: string;
  purchasePrice: number;
  valuation: number;
}

interface PurchaseReportRow {
  id: string;
  billNumber: string | null;
  totalAmount: number;
  paidAmount: number;
  purchaseDate: string;
  supplier: { name: string };
  items: {
    id: string;
    quantity: number;
    product: { name: string; unit: string };
  }[];
}

interface InvoiceReportRow {
  id: string;
  invoiceNumber: string;
  customerName: string;
  paymentMode: string;
  subtotal: number;
  gstAmount: number;
  grandTotal: number;
  status: string;
  createdAt: string;
}

interface CustomerRewardReportRow {
  id: string;
  name: string;
  phone: string;
  pointsBalance: number;
  lifetimePoints: number;
  earnedInRange: number;
  redeemedInRange: number;
  expiredInRange: number;
  approvedReceipts: number;
  pendingReceipts: number;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function downloadCsv(filename: string, header: string, rows: string[]) {
  const blob = new Blob([header + "\n" + rows.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { toast } = useToast();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [chartMode, setChartMode] = useState<"daily" | "monthly">("daily");
  const [activeTab, setActiveTab] = useState<
    "sales" | "top" | "valuation" | "purchases" | "lowstock" | "rewards"
  >("sales");

  const [summary, setSummary] = useState<ReportSummary>({
    totalSales: 0,
    totalTaxable: 0,
    totalGst: 0,
    cgst: 0,
    sgst: 0,
    grossProfit: 0,
    totalExpenses: 0,
    totalProfit: 0,
    invoiceCount: 0,
    stockValuation: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });
  const [dailySeries, setDailySeries] = useState<DailySalesPoint[]>([]);
  const [monthlySeries, setMonthlySeries] = useState<DailySalesPoint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);
  const [valuationRows, setValuationRows] = useState<ValuationRow[]>([]);
  const [lowStockRows, setLowStockRows] = useState<LowStockRow[]>([]);
  const [purchases, setPurchases] = useState<PurchaseReportRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceReportRow[]>([]);
  const [customerRewards, setCustomerRewards] = useState<
    CustomerRewardReportRow[]
  >([]);

  const loadReports = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetch(`/api/reports${qs}`);
      if (res.ok) {
        const data = await res.json();
        if (data.summary) setSummary(data.summary);
        setDailySeries(data.dailySeries ?? []);
        setMonthlySeries(data.monthlySeries ?? []);
        setTopProducts(data.topProducts ?? []);
        setValuationRows(data.stockValuationRows ?? []);
        setLowStockRows(data.lowStock ?? []);
        setPurchases(data.purchases ?? []);
        setInvoices(data.invoices ?? []);
        setCustomerRewards(data.customerRewards ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports(from, to);
  }, [from, to, loadReports]);

  const applyPreset = (preset: "all" | "month" | "7d" | "today") => {
    const now = new Date();
    const today = isoDate(now);
    if (preset === "all") {
      setFrom("");
      setTo("");
    } else if (preset === "today") {
      setFrom(today);
      setTo(today);
    } else if (preset === "7d") {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      setFrom(isoDate(d));
      setTo(today);
    } else {
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setFrom(isoDate(firstOfMonth));
      setTo(today);
    }
  };

  const handleExportCurrent = () => {
    if (activeTab === "sales") {
      downloadCsv(
        "agrawal-traders-gst-sales.csv",
        "Invoice,Date,Customer,Mode,Taxable,CGST,SGST,TotalGST,GrandTotal",
        invoices.map((i) => {
          const cgst = Math.round((i.gstAmount / 2) * 100) / 100;
          const sgst = Math.round((i.gstAmount / 2) * 100) / 100;
          return `${i.invoiceNumber},${i.createdAt},"${i.customerName.replace(
            /"/g,
            '""'
          )}",${i.paymentMode},${i.subtotal},${cgst},${sgst},${i.gstAmount},${
            i.grandTotal
          }`;
        })
      );
    } else if (activeTab === "top") {
      downloadCsv(
        "agrawal-traders-top-products.csv",
        "Product,QuantitySold,Unit,Revenue,Profit",
        topProducts.map(
          (tp) =>
            `"${tp.productName.replace(/"/g, '""')}",${tp.quantity},${
              tp.unit
            },${tp.revenue},${tp.profit}`
        )
      );
    } else if (activeTab === "valuation") {
      downloadCsv(
        "agrawal-traders-stock-valuation.csv",
        "SKU,Product,Category,RemainingStock,Unit,PurchasePrice,Valuation",
        valuationRows.map(
          (v) =>
            `${v.sku},"${v.name.replace(/"/g, '""')}","${v.categoryName}",${
              v.stockQty
            },${v.unit},${v.purchasePrice},${v.valuation}`
        )
      );
    } else if (activeTab === "purchases") {
      downloadCsv(
        "agrawal-traders-purchases.csv",
        "Date,Supplier,BillNo,Items,TotalAmount,PaidAmount",
        purchases.map(
          (p) =>
            `${p.purchaseDate},"${p.supplier.name.replace(/"/g, '""')}",${
              p.billNumber ?? ""
            },"${p.items
              .map((i) => `${i.product.name} x ${i.quantity}`)
              .join("; ")
              .replace(/"/g, '""')}",${p.totalAmount},${p.paidAmount}`
        )
      );
    } else if (activeTab === "rewards") {
      downloadCsv(
        "agrawal-traders-customer-rewards.csv",
        "Customer,Phone,PointsBalance,LifetimePoints,EarnedInRange,RedeemedInRange,ExpiredInRange,ApprovedReceipts,PendingReceipts",
        customerRewards.map(
          (r) =>
            `"${r.name.replace(/"/g, '""')}",${r.phone},${r.pointsBalance},${
              r.lifetimePoints
            },${r.earnedInRange},${r.redeemedInRange},${r.expiredInRange},${
              r.approvedReceipts
            },${r.pendingReceipts}`
        )
      );
    } else {
      downloadCsv(
        "agrawal-traders-low-stock.csv",
        "SKU,Product,RemainingStock,MinLevel,Unit,PurchasePrice",
        lowStockRows.map(
          (l) =>
            `${l.sku},"${l.name.replace(/"/g, '""')}",${l.stockQty},${
              l.minStockLevel
            },${l.unit},${l.purchasePrice}`
        )
      );
    }
    toast("Report CSV exported!", "info");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Reports &amp; Analytics
          </h1>
          <p className="text-xs text-slate-500">
            Daily/Monthly sales, GST breakup, top products, stock valuation, purchases &amp; low-stock alerts
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" onClick={handleExportCurrent}>
            <Download className="w-4 h-4" />
            <span>Export Current CSV</span>
          </Button>
          <Button variant="accent" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            <span>Print / PDF</span>
          </Button>
        </div>
      </div>

      {/* Date Filters */}
      <Card className="print:hidden">
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={!from && !to ? "primary" : "outline"}
              onClick={() => applyPreset("all")}
            >
              All Time
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyPreset("month")}
            >
              This Month
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyPreset("7d")}
            >
              Last 7 Days
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => applyPreset("today")}
            >
              Today
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                From
              </label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                To
              </label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-40"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Sales</p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                {formatINR(summary.totalSales)}
              </p>
              <p className="text-[11px] text-slate-400">
                {summary.invoiceCount} invoices
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Net Profit</p>
              <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                {formatINR(summary.totalProfit)}
              </p>
              <p className="text-[11px] text-slate-400">
                Gross: {formatINR(summary.grossProfit ?? summary.totalProfit)} • Exp:{" "}
                {formatINR(summary.totalExpenses ?? 0)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                GST Summary
              </p>
              <p className="font-heading text-2xl font-bold text-slate-900 mt-1">
                {formatINR(summary.totalGst)}
              </p>
              <p className="text-[11px] text-slate-400">
                CGST {formatINR(summary.cgst)} + SGST {formatINR(summary.sgst)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Stock Valuation
              </p>
              <p className="font-heading text-2xl font-bold text-slate-900 mt-1">
                {formatINR(summary.stockValuation)}
              </p>
              <p className="text-[11px] text-slate-400">
                Low: {summary.lowStockCount} • Out: {summary.outOfStockCount}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-2">
          <div className="flex items-center justify-end gap-1.5 print:hidden">
            <Button
              size="sm"
              variant={chartMode === "daily" ? "primary" : "outline"}
              onClick={() => setChartMode("daily")}
            >
              Daily Sales
            </Button>
            <Button
              size="sm"
              variant={chartMode === "monthly" ? "primary" : "outline"}
              onClick={() => setChartMode("monthly")}
            >
              Monthly Sales
            </Button>
          </div>
          <DashboardCharts
            data={chartMode === "daily" ? dailySeries : monthlySeries}
            title={
              chartMode === "daily"
                ? "Daily Sales & Profit"
                : "Monthly Sales & Profit"
            }
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Top-Selling Products (Revenue ₹)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProducts.slice(0, 6).map((t) => ({
                    name:
                      t.productName.length > 14
                        ? `${t.productName.slice(0, 14)}…`
                        : t.productName,
                    revenue: t.revenue,
                    profit: t.profit,
                  }))}
                  margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="revenue"
                    name="Revenue (₹)"
                    fill="#0f3d73"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="profit"
                    name="Profit (₹)"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabbed Reports Table */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5 print:hidden">
            {(
              [
                { id: "sales", label: `GST Sales (${invoices.length})` },
                { id: "top", label: `Top Products (${topProducts.length})` },
                {
                  id: "valuation",
                  label: `Stock Valuation (${valuationRows.length})`,
                },
                { id: "purchases", label: `Purchases (${purchases.length})` },
                {
                  id: "lowstock",
                  label: `Low Stock (${lowStockRows.length})`,
                },
                {
                  id: "rewards",
                  label: `Customer Rewards (${customerRewards.length})`,
                },
              ] as const
            ).map((t) => (
              <Button
                key={t.id}
                size="sm"
                variant={activeTab === t.id ? "primary" : "outline"}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </Button>
            ))}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportCurrent}
            className="print:hidden"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading report data...
            </div>
          ) : activeTab === "sales" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Taxable</TableHead>
                  <TableHead className="text-right">CGST</TableHead>
                  <TableHead className="text-right">SGST</TableHead>
                  <TableHead className="text-right">Grand Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center text-slate-400 py-8"
                    >
                      No invoices in this date range.
                    </TableCell>
                  </TableRow>
                ) : (
                  invoices.map((i) => {
                    const cgst = Math.round((i.gstAmount / 2) * 100) / 100;
                    const sgst = Math.round((i.gstAmount / 2) * 100) / 100;
                    return (
                      <TableRow key={i.id}>
                        <TableCell className="font-semibold">
                          {i.invoiceNumber}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {new Date(i.createdAt).toLocaleDateString("en-IN")}
                        </TableCell>
                        <TableCell>{i.customerName}</TableCell>
                        <TableCell className="text-xs">{i.paymentMode}</TableCell>
                        <TableCell className="text-right">
                          {formatINR(i.subtotal)}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {formatINR(cgst)}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {formatINR(sgst)}
                        </TableCell>
                        <TableCell className="text-right font-bold">
                          {formatINR(i.grandTotal)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          ) : activeTab === "top" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty Sold</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.map((tp) => (
                  <TableRow key={tp.productId}>
                    <TableCell className="font-medium text-slate-900">
                      {tp.productName}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {tp.quantity} {tp.unit}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(tp.revenue)}
                    </TableCell>
                    <TableCell className="text-right text-emerald-700 font-semibold">
                      {formatINR(tp.profit)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : activeTab === "valuation" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product / SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Remaining Stock</TableHead>
                  <TableHead className="text-right">Purchase Rate</TableHead>
                  <TableHead className="text-right">Stock Valuation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {valuationRows.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>
                      <div className="font-medium">{v.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {v.sku}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{v.categoryName}</TableCell>
                    <TableCell className="text-right text-xs font-semibold">
                      {v.stockQty} {v.unit}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {formatINR(v.purchasePrice)}
                    </TableCell>
                    <TableCell className="text-right font-bold text-primary-900">
                      {formatINR(v.valuation)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : activeTab === "purchases" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Bill #</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-slate-400 py-8"
                    >
                      No purchases in this date range.
                    </TableCell>
                  </TableRow>
                ) : (
                  purchases.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-xs text-slate-500">
                        {new Date(p.purchaseDate).toLocaleDateString("en-IN")}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {p.supplier.name}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {p.billNumber || "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {p.items
                          .map(
                            (i) =>
                              `${i.product.name} × ${i.quantity} ${i.product.unit}`
                          )
                          .join(", ")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(p.totalAmount)}
                      </TableCell>
                      <TableCell className="text-right text-emerald-700 font-semibold">
                        {formatINR(p.paidAmount)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : activeTab === "rewards" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="text-right">Lifetime</TableHead>
                  <TableHead className="text-right">Earned</TableHead>
                  <TableHead className="text-right">Redeemed</TableHead>
                  <TableHead className="text-right">Expired</TableHead>
                  <TableHead className="text-right">Receipts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customerRewards.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center text-slate-400 py-8"
                    >
                      No REGULAR customers with reward accounts found.
                    </TableCell>
                  </TableRow>
                ) : (
                  customerRewards.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-semibold text-slate-900">
                        {r.name}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {r.phone}
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary-900">
                        {r.pointsBalance} pts
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-600">
                        {r.lifetimePoints} pts
                      </TableCell>
                      <TableCell className="text-right text-emerald-700 font-semibold">
                        +{r.earnedInRange}
                      </TableCell>
                      <TableCell className="text-right text-amber-700 font-semibold">
                        -{r.redeemedInRange}
                      </TableCell>
                      <TableCell className="text-right text-rose-600">
                        -{r.expiredInRange}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        <span className="text-emerald-700 font-semibold">
                          {r.approvedReceipts} OK
                        </span>
                        {r.pendingReceipts > 0 && (
                          <span className="text-amber-600 ml-1.5">
                            ({r.pendingReceipts} pending)
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product / SKU</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead className="text-right">Min Level</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStockRows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-slate-400 py-8"
                    >
                      All products are well above minimum stock levels.
                    </TableCell>
                  </TableRow>
                ) : (
                  lowStockRows.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell>
                        <div className="font-medium">{l.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {l.sku}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {l.stockQty} {l.unit}
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-500">
                        {l.minStockLevel} {l.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={l.stockQty <= 0 ? "danger" : "warning"}
                        >
                          {l.stockQty <= 0 ? "Out of Stock" : "Low Stock"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
