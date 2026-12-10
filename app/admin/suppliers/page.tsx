"use client";

import React, { useEffect, useState } from "react";
import { History, PackagePlus, Plus } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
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

interface PurchaseHistoryRow {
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
}

interface SupplierRow {
  id: string;
  name: string;
  phone: string;
  gstin: string | null;
  payableBalance: number;
  purchases?: PurchaseHistoryRow[];
}

interface ProductOpt {
  id: string;
  name: string;
  purchasePrice: number;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [purchaseSup, setPurchaseSup] = useState<SupplierRow | null>(null);
  const [historySup, setHistorySup] = useState<SupplierRow | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");

  const [prodId, setProdId] = useState("");
  const [billNumber, setBillNumber] = useState("");
  const [qty, setQty] = useState("10");
  const [unitCost, setUnitCost] = useState("0");
  const [paid, setPaid] = useState("0");

  const load = async () => {
    const [sRes, pRes] = await Promise.all([
      fetch("/api/suppliers"),
      fetch("/api/products"),
    ]);
    const sJson = await sRes.json();
    const pJson = await pRes.json();
    setSuppliers(sJson.suppliers ?? []);
    const pList: ProductOpt[] = pJson.products ?? [];
    setProducts(pList);
    if (pList[0] && !prodId) {
      setProdId(pList[0].id);
      setUnitCost(String(pList[0].purchasePrice));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleProductChange = (nextProdId: string) => {
    setProdId(nextProdId);
    const matched = products.find((p) => p.id === nextProdId);
    if (matched) {
      setUnitCost(String(matched.purchasePrice));
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, gstin }),
    });
    setAddOpen(false);
    setName("");
    setPhone("");
    setGstin("");
    load();
  };

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseSup) return;
    await fetch("/api/suppliers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: purchaseSup.id,
        productId: prodId,
        billNumber: billNumber.trim() || null,
        quantity: Number(qty),
        unitCost: Number(unitCost),
        paidAmount: Number(paid),
      }),
    });
    setPurchaseSup(null);
    setBillNumber("");
    load();
  };

  const computedTotal =
    Math.round((Number(qty) || 0) * (Number(unitCost) || 0) * 100) / 100;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          Suppliers &amp; Stock Purchases
        </h1>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Supplier</span>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead>Phone / GSTIN</TableHead>
                <TableHead>Payable Balance</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suppliers.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-semibold">{s.name}</TableCell>
                  <TableCell className="text-xs">
                    {s.phone} • {s.gstin ?? "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.payableBalance > 0 ? "warning" : "success"}>
                      {formatINR(s.payableBalance)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setHistorySup(s)}
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>History</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPurchaseSup(s)}
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>Record Purchase</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add Supplier">
        <form onSubmit={handleAdd} className="space-y-3">
          <Input required placeholder="Supplier Name *" value={name} onChange={(e) => setName(e.target.value)} />
          <Input required placeholder="Phone *" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input placeholder="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value)} />
          <Button type="submit" className="w-full">Save Supplier</Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(purchaseSup)}
        onClose={() => setPurchaseSup(null)}
        title={`Purchase Entry — ${purchaseSup?.name ?? ""}`}
      >
        <form onSubmit={handlePurchase} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Product *</label>
            <Select
              value={prodId}
              onChange={(e) => handleProductChange(e.target.value)}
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
              placeholder="Optional (e.g. SUP-1042)"
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Qty</label>
              <Input type="number" min="1" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Unit Cost</label>
              <Input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Paid Now</label>
              <Input type="number" min="0" step="0.01" value={paid} onChange={(e) => setPaid(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <span className="text-slate-600">Purchase Total:</span>
            <strong className="text-sm text-primary-900">
              {formatINR(computedTotal)}
            </strong>
          </div>
          <Button type="submit" className="w-full">Save Purchase &amp; Increase Stock</Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(historySup)}
        onClose={() => setHistorySup(null)}
        title={`Purchase History — ${historySup?.name ?? ""}`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-lg">
            <span className="text-slate-600">Payable Balance</span>
            <Badge
              variant={
                (historySup?.payableBalance ?? 0) > 0 ? "warning" : "success"
              }
            >
              {formatINR(historySup?.payableBalance ?? 0)}
            </Badge>
          </div>
          {!historySup?.purchases || historySup.purchases.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              No purchases recorded yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Bill #</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historySup.purchases.map((pur) => (
                  <TableRow key={pur.id}>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(pur.purchaseDate).toLocaleDateString("en-IN")}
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
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Dialog>
    </div>
  );
}
