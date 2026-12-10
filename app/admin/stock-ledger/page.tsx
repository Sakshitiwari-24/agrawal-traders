"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Ban,
  ClipboardCheck,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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

interface StockMovementRow {
  id: string;
  type: "IN" | "OUT" | "ADJUST";
  quantity: number;
  reason: string | null;
  reference: string | null;
  isCancelled?: boolean;
  cancelReason?: string | null;
  createdAt: string;
  product: {
    name: string;
    sku: string;
    unit: string;
  };
  user: {
    name: string;
    email: string;
  } | null;
}

interface ProductStockRow {
  id: string;
  name: string;
  sku: string;
  unit: string;
  stockQty: number;
  minStockLevel: number;
}

const FILTER_TYPES = ["ALL", "IN", "OUT", "ADJUST"] as const;
type FilterType = (typeof FILTER_TYPES)[number];

export default function StockLedgerPage() {
  const [tab, setTab] = useState<"ledger" | "audit">("ledger");
  const [movements, setMovements] = useState<StockMovementRow[]>([]);
  const [products, setProducts] = useState<ProductStockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<FilterType>("ALL");
  const [search, setSearch] = useState("");

  // Quick Adjust state
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProdId, setAdjProdId] = useState("");
  const [adjType, setAdjType] = useState<"IN" | "OUT" | "ADJUST">("IN");
  const [adjQty, setAdjQty] = useState("1");
  const [adjReason, setAdjReason] = useState("");
  const [adjSaving, setAdjSaving] = useState(false);

  // Physical Audit state
  const [auditCounts, setAuditCounts] = useState<Record<string, string>>({});
  const [auditSearch, setAuditSearch] = useState("");
  const [auditPosting, setAuditPosting] = useState(false);
  const [auditMessage, setAuditMessage] = useState("");

  // Cancel movement state
  const [cancelTarget, setCancelTarget] = useState<StockMovementRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const fetchAll = useCallback(async (filter: FilterType) => {
    setLoading(true);
    try {
      const qs = filter === "ALL" ? "" : `?type=${filter}`;
      const [mRes, pRes] = await Promise.all([
        fetch(`/api/stock-movements${qs}`),
        fetch("/api/products"),
      ]);
      if (mRes.ok) {
        const mData = await mRes.json();
        setMovements(mData.movements || []);
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        const list: ProductStockRow[] = pData.products || [];
        setProducts(list);
        if (list[0]) {
          setAdjProdId((prev) => prev || list[0].id);
        }
        const initialCounts: Record<string, string> = {};
        for (const p of list) {
          initialCounts[p.id] = String(p.stockQty);
        }
        setAuditCounts(initialCounts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll(typeFilter);
  }, [typeFilter, fetchAll]);

  const handleQuickAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjProdId) return;
    setAdjSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_stock",
          id: adjProdId,
          type: adjType,
          qty: Number(adjQty),
          reason: adjReason.trim() || "Manual adjustment",
        }),
      });
      if (res.ok) {
        setAdjOpen(false);
        setAdjQty("1");
        setAdjReason("");
        await fetchAll(typeFilter);
      }
    } finally {
      setAdjSaving(false);
    }
  };

  const changedAuditItems = products
    .map((p) => {
      const physical = Number(auditCounts[p.id] ?? p.stockQty);
      const safePhysical = Number.isNaN(physical) ? p.stockQty : physical;
      const variance = Math.round((safePhysical - p.stockQty) * 100) / 100;
      return { product: p, physical: safePhysical, variance };
    })
    .filter((entry) => Math.abs(entry.variance) > 0.001);

  const handlePostAudit = async () => {
    if (changedAuditItems.length === 0) return;
    setAuditPosting(true);
    setAuditMessage("");
    let posted = 0;

    for (const entry of changedAuditItems) {
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_stock",
          id: entry.product.id,
          type: "ADJUST",
          qty: entry.variance,
          reason: `Physical Stock Audit (System: ${entry.product.stockQty}, Physical: ${entry.physical})`,
        }),
      });
      if (res.ok) posted++;
    }

    setAuditPosting(false);
    setAuditMessage(`Posted ${posted} physical stock audit adjustment(s).`);
    await fetchAll(typeFilter);
  };

  const handleCancelMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelError("");
    setCancelling(true);
    try {
      const res = await fetch("/api/stock-movements", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cancelTarget.id,
          reason: cancelReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCancelError(data.error || "Failed to cancel movement");
        return;
      }
      setCancelTarget(null);
      setCancelReason("");
      await fetchAll(typeFilter);
    } finally {
      setCancelling(false);
    }
  };

  const filteredMovements = movements.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.product.name.toLowerCase().includes(q) ||
      m.product.sku.toLowerCase().includes(q) ||
      (m.reason ?? "").toLowerCase().includes(q) ||
      (m.reference && m.reference.toLowerCase().includes(q)) ||
      (m.user?.name && m.user.name.toLowerCase().includes(q))
    );
  });

  const filteredAuditProducts = products.filter((p) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Stock &amp; Movement Ledger
          </h1>
          <p className="text-xs text-slate-500">
            Audit trail of IN / OUT / ADJUST movements, quick adjustments, and physical stock audit
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === "ledger" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("ledger")}
          >
            <span>Movement Ledger</span>
          </Button>
          <Button
            variant={tab === "audit" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("audit")}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Physical Stock Audit</span>
          </Button>
          <Button
            variant="accent"
            size="sm"
            onClick={() => setAdjOpen(true)}
          >
            <ArrowUpDown className="w-4 h-4" />
            <span>Quick Adjust</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchAll(typeFilter)}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {auditMessage && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {auditMessage}
        </div>
      )}

      {tab === "ledger" ? (
        <>
          <Card>
            <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {FILTER_TYPES.map((t) => (
                  <Button
                    key={t}
                    size="sm"
                    variant={typeFilter === t ? "primary" : "outline"}
                    onClick={() => setTypeFilter(t)}
                  >
                    {t}
                  </Button>
                ))}
              </div>
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search item, SKU, reason, ref..."
                  className="pl-9"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Loading stock movements...
                </div>
              ) : filteredMovements.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No stock movements match your filters.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date &amp; Time</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>By</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMovements.map((m) => {
                      const badgeVariant =
                        m.type === "IN"
                          ? "success"
                          : m.type === "OUT"
                          ? "danger"
                          : "warning";
                      const signedQty =
                        m.quantity > 0 ? `+${m.quantity}` : `${m.quantity}`;

                      return (
                        <TableRow
                          key={m.id}
                          className={m.isCancelled ? "opacity-55 bg-slate-50/70" : undefined}
                        >
                          <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                            {new Date(m.createdAt).toLocaleString("en-IN")}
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
                            <div className="flex items-center gap-1.5">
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
                              {m.isCancelled && <Badge variant="danger">Cancelled</Badge>}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                            <span
                              className={`${
                                m.isCancelled ? "line-through text-slate-400" : ""
                              } ${
                                m.isCancelled
                                  ? ""
                                  : m.quantity > 0
                                  ? "text-emerald-700"
                                  : m.quantity < 0
                                  ? "text-rose-700"
                                  : "text-slate-600"
                              }`}
                            >
                              {signedQty} {m.product.unit}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-slate-700">
                            <div>{m.reason || "—"}</div>
                            {m.isCancelled && m.cancelReason && (
                              <div className="text-[11px] text-rose-600">
                                Cancelled: {m.cancelReason}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-500">
                            {m.reference || "—"}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {m.user?.name || "System"}
                          </TableCell>
                          <TableCell className="text-right">
                            {!m.isCancelled ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setCancelTarget(m);
                                  setCancelReason("");
                                  setCancelError("");
                                }}
                                title="Cancel movement with reason"
                              >
                                <Ban className="w-3.5 h-3.5 text-rose-600" />
                                <span>Cancel</span>
                              </Button>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <CardTitle>Physical Stock Count &amp; Variance</CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter physical shelf counts; items with non-zero variance will post ADJUST movements.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter product or SKU..."
                  className="pl-9"
                />
              </div>
              <Button
                variant="accent"
                disabled={auditPosting || changedAuditItems.length === 0}
                onClick={handlePostAudit}
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>
                  {auditPosting
                    ? "Posting..."
                    : `Post Audit Adjustments (${changedAuditItems.length})`}
                </span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product / SKU</TableHead>
                  <TableHead className="text-right">System Stock</TableHead>
                  <TableHead className="text-right">Physical Count</TableHead>
                  <TableHead className="text-right">Variance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAuditProducts.map((p) => {
                  const val = auditCounts[p.id] ?? String(p.stockQty);
                  const num = Number(val);
                  const variance = Number.isNaN(num)
                    ? 0
                    : Math.round((num - p.stockQty) * 100) / 100;

                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {p.sku}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold">
                        {p.stockQty} {p.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.01"
                          value={val}
                          onChange={(e) =>
                            setAuditCounts((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          className="w-28 ml-auto text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            Math.abs(variance) < 0.001
                              ? "default"
                              : variance > 0
                              ? "success"
                              : "danger"
                          }
                        >
                          {variance > 0 ? `+${variance}` : variance} {p.unit}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Quick Adjust Dialog */}
      <Dialog
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Quick Stock Adjustment"
      >
        <form onSubmit={handleQuickAdjust} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Product *
            </label>
            <Select
              value={adjProdId}
              onChange={(e) => setAdjProdId(e.target.value)}
              required
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.stockQty} {p.unit})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Type</label>
              <Select
                value={adjType}
                onChange={(e) =>
                  setAdjType(e.target.value as "IN" | "OUT" | "ADJUST")
                }
              >
                <option value="IN">Stock In (+)</option>
                <option value="OUT">Stock Out (-)</option>
                <option value="ADJUST">Manual Adjustment (+/-)</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Quantity *
              </label>
              <Input
                type="number"
                step="0.01"
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Reason *
            </label>
            <Input
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Damaged / Opening stock / Site return"
            />
          </div>
          <Button type="submit" disabled={adjSaving} className="w-full">
            {adjSaving ? "Saving..." : "Save Stock Movement"}
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Stock Movement"
      >
        <form onSubmit={handleCancelMovement} className="space-y-4">
          {cancelTarget && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">
                {cancelTarget.product.name} ({cancelTarget.product.sku})
              </div>
              <div>
                Type: <strong>{cancelTarget.type}</strong> • Qty:{" "}
                <strong>
                  {cancelTarget.quantity > 0
                    ? `+${cancelTarget.quantity}`
                    : cancelTarget.quantity}{" "}
                  {cancelTarget.product.unit}
                </strong>
              </div>
              <div className="text-slate-500">
                Cancelled movements remain visible in the audit ledger and are excluded from stock totals.
              </div>
            </div>
          )}
          {cancelError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {cancelError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Cancellation Reason * (min 3 characters)
            </label>
            <Input
              required
              minLength={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Wrong SKU selected during entry"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelTarget(null)}
            >
              Keep Entry
            </Button>
            <Button type="submit" disabled={cancelling}>
              {cancelling ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
