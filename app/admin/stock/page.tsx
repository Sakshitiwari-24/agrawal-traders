"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Download,
  PackagePlus,
  Search,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Dialog,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface MetaOption {
  id: string;
  name: string;
}

interface StockRow {
  id: string;
  name: string;
  sku: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  minStockLevel: number;
  categoryId: string;
  brandId: string | null;
  supplierId: string | null;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
  openingStock: number;
  totalIn: number;
  totalOut: number;
  totalAdjust: number;
  remainingStock: number;
}

export default function AdminStockPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [categories, setCategories] = useState<MetaOption[]>([]);
  const [brands, setBrands] = useState<MetaOption[]>([]);
  const [suppliers, setSuppliers] = useState<MetaOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");

  // Stock In Dialog
  const [stockInOpen, setStockInOpen] = useState(false);
  const [inSupplierId, setInSupplierId] = useState("");
  const [inProductId, setInProductId] = useState("");
  const [inQty, setInQty] = useState("10");
  const [inCost, setInCost] = useState("0");
  const [inBillNo, setInBillNo] = useState("");
  const [savingIn, setSavingIn] = useState(false);

  // Stock Adjustment Dialog
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjKind, setAdjKind] = useState<
    "damage" | "loss" | "corr_add" | "corr_sub"
  >("damage");
  const [adjQty, setAdjQty] = useState("1");
  const [adjReason, setAdjReason] = useState("");
  const [savingAdj, setSavingAdj] = useState(false);

  const loadData = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      const qs = params.toString() ? `?${params.toString()}` : "";

      const [stockRes, metaRes] = await Promise.all([
        fetch(`/api/stock${qs}`),
        fetch("/api/meta"),
      ]);
      if (stockRes.ok) {
        const sData = await stockRes.json();
        const list: StockRow[] = sData.rows ?? [];
        setRows(list);
        if (list[0]) {
          setInProductId((prev) => prev || list[0].id);
          setInCost((prev) =>
            prev === "0" ? String(list[0].purchasePrice) : prev
          );
          setAdjProductId((prev) => prev || list[0].id);
        }
      }
      if (metaRes.ok) {
        const mData = await metaRes.json();
        setCategories(mData.categories ?? []);
        setBrands(mData.brands ?? []);
        const supList: MetaOption[] = mData.suppliers ?? [];
        setSuppliers(supList);
        if (supList[0]) {
          setInSupplierId((prev) => prev || supList[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(from, to);
  }, [from, to, loadData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (catFilter && r.categoryId !== catFilter) return false;
      if (brandFilter && r.brandId !== brandFilter) return false;
      if (
        q &&
        !r.name.toLowerCase().includes(q) &&
        !r.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, query, catFilter, brandFilter]);

  const handleInProductChange = (prodId: string) => {
    setInProductId(prodId);
    const found = rows.find((r) => r.id === prodId);
    if (found) {
      setInCost(String(found.purchasePrice));
      if (found.supplierId) setInSupplierId(found.supplierId);
    }
  };

  const handleStockInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inSupplierId || !inProductId) return;
    setSavingIn(true);
    try {
      const qtyNum = Number(inQty);
      const costNum = Number(inCost);
      const totalAmt = Math.round(qtyNum * costNum * 100) / 100;
      const res = await fetch("/api/suppliers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: inSupplierId,
          productId: inProductId,
          billNumber: inBillNo.trim() || null,
          quantity: qtyNum,
          unitCost: costNum,
          paidAmount: totalAmt,
        }),
      });
      if (!res.ok) {
        toast("Failed to record Stock In", "error");
        return;
      }
      toast("Stock In & Purchase recorded!", "success");
      setStockInOpen(false);
      setInBillNo("");
      await loadData(from, to);
    } finally {
      setSavingIn(false);
    }
  };

  const handleAdjSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjProductId) return;
    setSavingAdj(true);
    try {
      const mag = Math.abs(Number(adjQty) || 0);
      if (mag <= 0) {
        toast("Quantity must be greater than 0", "error");
        return;
      }
      const signedQty = adjKind === "corr_add" ? mag : -mag;
      const prefix =
        adjKind === "damage"
          ? "Damage"
          : adjKind === "loss"
          ? "Loss"
          : "Correction";
      const reasonText = adjReason.trim()
        ? `${prefix}: ${adjReason.trim()}`
        : prefix;

      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_stock",
          id: adjProductId,
          type: "ADJUST",
          qty: signedQty,
          reason: reasonText,
        }),
      });
      if (!res.ok) {
        toast("Failed to record stock adjustment", "error");
        return;
      }
      toast("Stock adjustment posted!", "success");
      setAdjOpen(false);
      setAdjQty("1");
      setAdjReason("");
      await loadData(from, to);
    } finally {
      setSavingAdj(false);
    }
  };

  const handleExportCsv = () => {
    const header =
      "Product,SKU,Category,Brand,Unit,OpeningStock,TotalIN,TotalOUT,Adjustments,RemainingStock,MinStock,Status\n";
    const lines = filtered
      .map((r) => {
        const status =
          r.remainingStock <= 0
            ? "Out of Stock"
            : r.remainingStock <= r.minStockLevel
            ? "Low Stock"
            : "In Stock";
        return `"${r.name.replace(/"/g, '""')}",${r.sku},"${
          r.category?.name ?? ""
        }","${r.brand?.name ?? ""}",${r.unit},${r.openingStock},${
          r.totalIn
        },${r.totalOut},${r.totalAdjust},${r.remainingStock},${
          r.minStockLevel
        },${status}`;
      })
      .join("\n");

    const blob = new Blob([header + lines], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agrawal-traders-stock-summary.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Stock CSV exported", "info");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Stock Management
          </h1>
          <p className="text-xs text-slate-500">
            Opening stock, Total IN, Total OUT &amp; Remaining stock computed from StockMovement entries. Click any product for movement history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </Button>
          <Button variant="outline" onClick={() => setAdjOpen(true)}>
            <ArrowUpDown className="w-4 h-4" />
            <span>Stock Adjustment</span>
          </Button>
          <Button variant="accent" onClick={() => setStockInOpen(true)}>
            <PackagePlus className="w-4 h-4" />
            <span>Stock In</span>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product or SKU..."
              className="pl-9"
            />
          </div>
          <Select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <div>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              title="From date"
            />
          </div>
          <div>
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              title="To date"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Calculating live stock from movements...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No stock records match your filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category / Brand</TableHead>
                  <TableHead className="text-right">Opening</TableHead>
                  <TableHead className="text-right">Total IN</TableHead>
                  <TableHead className="text-right">Total OUT</TableHead>
                  <TableHead className="text-right">Adjust</TableHead>
                  <TableHead className="text-right">Remaining Stock</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => {
                  const status =
                    r.remainingStock <= 0
                      ? {
                          label: "Out of Stock",
                          cls: "bg-red-100 text-red-700",
                        }
                      : r.remainingStock <= r.minStockLevel
                      ? {
                          label: "Low Stock",
                          cls: "bg-orange-100 text-orange-800",
                        }
                      : {
                          label: "In Stock",
                          cls: "bg-emerald-100 text-emerald-800",
                        };

                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        <Link
                          href={`/admin/stock/${r.id}`}
                          className="font-semibold text-primary-900 hover:underline block"
                        >
                          {r.name}
                        </Link>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {r.sku} • Min {r.minStockLevel} {r.unit}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{r.category?.name}</div>
                        <div className="text-slate-400">
                          {r.brand?.name ?? "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {r.openingStock}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-emerald-700 tabular-nums">
                        +{r.totalIn}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-rose-700 tabular-nums">
                        -{r.totalOut}
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-600 tabular-nums">
                        {r.totalAdjust >= 0
                          ? `+${r.totalAdjust}`
                          : r.totalAdjust}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-bold text-slate-900 tabular-nums">
                            {r.remainingStock} {r.unit}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${status.cls}`}
                          >
                            {status.label}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Stock In Dialog (creates Purchase + IN movement) */}
      <Dialog
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        title="Stock In (Supplier Purchase)"
      >
        <form onSubmit={handleStockInSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Supplier *
            </label>
            <Select
              value={inSupplierId}
              onChange={(e) => setInSupplierId(e.target.value)}
              required
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Product *
            </label>
            <Select
              value={inProductId}
              onChange={(e) => handleInProductChange(e.target.value)}
              required
            >
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.remainingStock} {r.unit})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Quantity *
              </label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={inQty}
                onChange={(e) => setInQty(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Purchase Price (₹)
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                required
                value={inCost}
                onChange={(e) => setInCost(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Invoice No.
              </label>
              <Input
                value={inBillNo}
                onChange={(e) => setInBillNo(e.target.value)}
                placeholder="e.g. INV-901"
              />
            </div>
          </div>
          <div className="flex justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5">
            <span className="text-slate-600">Purchase Total:</span>
            <strong className="text-primary-900">
              {formatINR((Number(inQty) || 0) * (Number(inCost) || 0))}
            </strong>
          </div>
          <Button type="submit" disabled={savingIn} className="w-full">
            {savingIn ? "Saving..." : "Record Stock In"}
          </Button>
        </form>
      </Dialog>

      {/* Stock Adjustment Dialog */}
      <Dialog
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Stock Adjustment (Damage / Loss / Correction)"
      >
        <form onSubmit={handleAdjSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Product *
            </label>
            <Select
              value={adjProductId}
              onChange={(e) => setAdjProductId(e.target.value)}
              required
            >
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.remainingStock} {r.unit})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Adjustment Type
              </label>
              <Select
                value={adjKind}
                onChange={(e) =>
                  setAdjKind(
                    e.target.value as
                      | "damage"
                      | "loss"
                      | "corr_add"
                      | "corr_sub"
                  )
                }
              >
                <option value="damage">Damage (-)</option>
                <option value="loss">Loss / Theft (-)</option>
                <option value="corr_add">Count Correction (+)</option>
                <option value="corr_sub">Count Correction (-)</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Quantity *
              </label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reason *</label>
            <Input
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Broken tiles during unloading"
            />
          </div>
          <Button type="submit" disabled={savingAdj} className="w-full">
            {savingAdj ? "Saving..." : "Save Stock Adjustment"}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
