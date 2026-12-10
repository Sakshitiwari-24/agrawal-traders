"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, PackagePlus, Plus } from "lucide-react";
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
import { formatINR } from "@/lib/utils";

interface PurchaseRow {
  id: string;
  supplierId: string;
  supplierName: string;
  billNumber: string | null;
  totalAmount: number;
  paidAmount: number;
  purchaseDate: string;
  items: {
    id: string;
    quantity: number;
    unitCost: number;
    lineTotal: number;
    product: { name: string; unit: string };
  }[];
}

interface SupplierOpt {
  id: string;
  name: string;
  purchases?: {
    id: string;
    billNumber: string | null;
    totalAmount: number;
    paidAmount: number;
    purchaseDate: string;
    items: {
      id: string;
      quantity: number;
      unitCost: number;
      lineTotal: number;
      product: { name: string; unit: string };
    }[];
  }[];
}

interface ProductOpt {
  id: string;
  name: string;
  sku: string;
  unit: string;
  purchasePrice: number;
  stockQty: number;
  minStockLevel: number;
  supplierId?: string | null;
  supplier?: { id: string; name: string } | null;
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOpt[]>([]);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [supplierId, setSupplierId] = useState("");
  const [prodId, setProdId] = useState("");
  const [billNumber, setBillNumber] = useState("");
  const [qty, setQty] = useState("10");
  const [unitCost, setUnitCost] = useState("0");
  const [paid, setPaid] = useState("0");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [sRes, pRes] = await Promise.all([
      fetch("/api/suppliers"),
      fetch("/api/products"),
    ]);
    const sJson = await sRes.json();
    const pJson = await pRes.json();

    const supList: SupplierOpt[] = sJson.suppliers ?? [];
    const prodList: ProductOpt[] = pJson.products ?? [];
    setSuppliers(supList);
    setProducts(prodList);

    if (supList[0] && !supplierId) setSupplierId(supList[0].id);
    if (prodList[0] && !prodId) {
      setProdId(prodList[0].id);
      setUnitCost(String(prodList[0].purchasePrice));
    }

    const flat: PurchaseRow[] = [];
    for (const s of supList) {
      for (const pur of s.purchases ?? []) {
        flat.push({
          ...pur,
          supplierId: s.id,
          supplierName: s.name,
        });
      }
    }
    flat.sort(
      (a, b) =>
        new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime()
    );
    setPurchases(flat);
  };

  useEffect(() => {
    load();
  }, []);

  const handleProductChange = (nextId: string) => {
    setProdId(nextId);
    const prod = products.find((p) => p.id === nextId);
    if (prod) setUnitCost(String(prod.purchasePrice));
  };

  const handleReorder = (p: ProductOpt) => {
    const suggestedQty = Math.max(
      10,
      Math.ceil(p.minStockLevel * 3 - Math.max(0, p.stockQty))
    );
    setSupplierId(p.supplierId || suppliers[0]?.id || "");
    setProdId(p.id);
    setQty(String(suggestedQty));
    setUnitCost(String(p.purchasePrice));
    setPaid("0");
    setBillNumber("");
    setModalOpen(true);
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !prodId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          productId: prodId,
          billNumber: billNumber.trim() || null,
          quantity: Number(qty),
          unitCost: Number(unitCost),
          paidAmount: Number(paid),
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        setBillNumber("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const computedTotal =
    Math.round((Number(qty) || 0) * (Number(unitCost) || 0) * 100) / 100;

  const lowStockItems = products
    .filter((p) => p.stockQty <= p.minStockLevel)
    .sort((a, b) => a.stockQty - b.stockQty);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Purchases &amp; Stock In
          </h1>
          <p className="text-xs text-slate-500">
            Purchase orders from suppliers automatically increase stock and log Stock In movements
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Record Purchase</span>
        </Button>
      </div>

      {lowStockItems.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Auto Reorder Suggestions ({lowStockItems.length})</span>
            </CardTitle>
            <Badge variant="warning">Low / Out of Stock</Badge>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead className="text-right">Current / Min</TableHead>
                  <TableHead className="text-right">Suggested Qty</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStockItems.slice(0, 8).map((p) => {
                  const suggestedQty = Math.max(
                    10,
                    Math.ceil(p.minStockLevel * 3 - Math.max(0, p.stockQty))
                  );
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
                      <TableCell className="text-xs text-slate-600">
                        {p.supplier?.name || suppliers[0]?.name || "Default"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={p.stockQty <= 0 ? "danger" : "warning"}>
                          {p.stockQty} / {p.minStockLevel} {p.unit}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-primary-900">
                        {suggestedQty} {p.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => handleReorder(p)}
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>Reorder</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Bill #</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchases.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center text-slate-400 py-8"
                  >
                    No purchases recorded yet. Click &quot;Record Purchase&quot; to add stock from a supplier.
                  </TableCell>
                </TableRow>
              ) : (
                purchases.map((pur) => {
                  const due = Math.max(
                    0,
                    Math.round((pur.totalAmount - pur.paidAmount) * 100) / 100
                  );
                  return (
                    <TableRow key={pur.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(pur.purchaseDate).toLocaleDateString("en-IN")}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {pur.supplierName}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {pur.billNumber || "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {pur.items
                          .map(
                            (it) =>
                              `${it.product?.name ?? "Item"} × ${it.quantity} ${
                                it.product?.unit ?? ""
                              }`
                          )
                          .join(", ")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(pur.totalAmount)}
                      </TableCell>
                      <TableCell className="text-right text-emerald-700 font-semibold">
                        {formatINR(pur.paidAmount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={due > 0 ? "warning" : "success"}>
                          {formatINR(due)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Supplier Purchase"
      >
        <form onSubmit={handleSavePurchase} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Supplier *
            </label>
            <Select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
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
              value={prodId}
              onChange={(e) => handleProductChange(e.target.value)}
              required
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Supplier Bill Number
            </label>
            <Input
              placeholder="Optional (e.g. SUP-2026-01)"
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Qty</label>
              <Input
                type="number"
                min="1"
                step="0.01"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Unit Cost
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Paid Now
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <span className="text-slate-600">Purchase Total:</span>
            <strong className="text-sm text-primary-900">
              {formatINR(computedTotal)}
            </strong>
          </div>
          <Button type="submit" disabled={saving} className="w-full">
            <PackagePlus className="w-4 h-4" />
            <span>
              {saving ? "Saving..." : "Save Purchase & Increase Stock"}
            </span>
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
