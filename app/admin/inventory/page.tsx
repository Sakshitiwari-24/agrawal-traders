"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  Download,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  Tags,
  Trash2,
  Upload,
} from "lucide-react";
import {
  Badge,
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

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  barcode?: string | null;
  hsnCode: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  gstPercent: number;
  stockQty: number;
  minStockLevel: number;
  categoryId: string;
  brandId?: string | null;
  supplierId?: string | null;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  supplier?: { id: string; name: string } | null;
}

interface ParsedCsvRow {
  sku: string;
  name: string;
  category: string;
  unit: string;
  hsnCode: string;
  gstPercent: number;
  purchasePrice: number;
  sellingPrice: number;
  stockQty: number;
  minStockLevel: number;
  barcode: string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function InventoryPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<MetaOption[]>([]);
  const [brands, setBrands] = useState<MetaOption[]>([]);
  const [suppliers, setSuppliers] = useState<MetaOption[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProductRow | null>(null);
  const [adjustItem, setAdjustItem] = useState<ProductRow | null>(null);
  const [labelItem, setLabelItem] = useState<ProductRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newBrandName, setNewBrandName] = useState("");
  const [metaError, setMetaError] = useState("");
  const [metaBusy, setMetaBusy] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedCsvRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Add / Edit item form
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [hsnCode, setHsnCode] = useState("3917");
  const [gstPercent, setGstPercent] = useState("18");
  const [unit, setUnit] = useState("pcs");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("0");
  const [stockQty, setStockQty] = useState("0");
  const [minStockLevel, setMinStockLevel] = useState("5");

  // Adjust stock form
  const [adjType, setAdjType] = useState("IN");
  const [adjQty, setAdjQty] = useState("1");
  const [adjReason, setAdjReason] = useState("");

  const loadProducts = async () => {
    const res = await fetch("/api/products");
    const data = await res.json();
    setProducts(data.products ?? []);
  };

  const loadMeta = async () => {
    const res = await fetch("/api/meta");
    if (res.ok) {
      const data = await res.json();
      setCategories(data.categories ?? []);
      setBrands(data.brands ?? []);
      setSuppliers(data.suppliers ?? []);
    }
  };

  useEffect(() => {
    loadProducts();
    loadMeta();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "low" && !(p.stockQty > 0 && p.stockQty <= p.minStockLevel))
        return false;
      if (filter === "out" && p.stockQty > 0) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !(p.barcode && p.barcode.toLowerCase().includes(q))
      )
        return false;
      return true;
    });
  }, [products, query, filter]);

  const openAddDialog = () => {
    setEditingItem(null);
    setFormError("");
    setName("");
    setSku("");
    setBarcode("");
    setHsnCode("3917");
    setGstPercent("18");
    setUnit("pcs");
    setCategoryId(categories[0]?.id ?? products[0]?.categoryId ?? "");
    setBrandId("");
    setSupplierId("");
    setPurchasePrice("0");
    setSellingPrice("0");
    setStockQty("0");
    setMinStockLevel("5");
    setItemDialogOpen(true);
  };

  const openEditDialog = (p: ProductRow) => {
    setEditingItem(p);
    setFormError("");
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode ?? "");
    setHsnCode(p.hsnCode || "3917");
    setGstPercent(String(p.gstPercent ?? 18));
    setUnit(p.unit || "pcs");
    setCategoryId(p.categoryId || categories[0]?.id || "");
    setBrandId(p.brandId ?? p.brand?.id ?? "");
    setSupplierId(p.supplierId ?? p.supplier?.id ?? "");
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setMinStockLevel(String(p.minStockLevel));
    setItemDialogOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCategory =
      categoryId || categories[0]?.id || products[0]?.categoryId;
    if (!chosenCategory) {
      setFormError("Please select a category.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...(editingItem
          ? { id: editingItem.id }
          : { stockQty: Number(stockQty) }),
        name,
        sku,
        barcode: barcode.trim() || null,
        hsnCode: hsnCode.trim() || "3917",
        gstPercent: Number(gstPercent),
        unit,
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        minStockLevel: Number(minStockLevel),
        categoryId: chosenCategory,
        brandId: brandId || null,
        supplierId: supplierId || null,
      };

      const res = await fetch("/api/products", {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFormError(err.error || "Failed to save item");
        return;
      }

      setItemDialogOpen(false);
      setEditingItem(null);
      loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    await fetch("/api/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "adjust_stock",
        id: adjustItem.id,
        type: adjType,
        qty: Number(adjQty),
        reason: adjReason || "Manual adjustment",
      }),
    });
    setAdjustItem(null);
    setAdjType("IN");
    setAdjQty("1");
    setAdjReason("");
    loadProducts();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this item?")) return;
    await fetch(`/api/products?id=${id}`, { method: "DELETE" });
    loadProducts();
  };

  const handleExportCsv = () => {
    const header =
      "SKU,Name,Category,Brand,Unit,HSN,GSTPercent,PurchasePrice,SellingPrice,Stock,MinStock,Barcode\n";
    const lines = products
      .map((p) =>
        [
          p.sku,
          p.name,
          p.category?.name ?? "",
          p.brand?.name ?? "",
          p.unit,
          p.hsnCode,
          p.gstPercent,
          p.purchasePrice,
          p.sellingPrice,
          p.stockQty,
          p.minStockLevel,
          p.barcode ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([header + lines], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agrawal-traders-inventory.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const header =
      "sku,name,category,unit,hsnCode,gstPercent,purchasePrice,sellingPrice,stockQty,minStockLevel,barcode\n";
    const sample =
      "PIPE-CPVC-25,Astral CPVC Pipe 25mm (3m),Pipes,3m length,3917,18,220,285,50,10,890123456001\n";
    const blob = new Blob([header + sample], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agrawal-traders-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setImportSummary("");
    const file = e.target.files?.[0];
    if (!file) {
      setParsedRows([]);
      return;
    }
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const rows: ParsedCsvRow[] = [];
    for (const line of lines) {
      const cols = splitCsvLine(line);
      if (cols.length < 2) continue;
      if (cols[0].toLowerCase() === "sku") continue;
      rows.push({
        sku: cols[0],
        name: cols[1],
        category: cols[2] || "",
        unit: cols[3] || "pcs",
        hsnCode: cols[4] || "3917",
        gstPercent: Number(cols[5] ?? 18) || 18,
        purchasePrice: Number(cols[6] ?? 0) || 0,
        sellingPrice: Number(cols[7] ?? 0) || 0,
        stockQty: Number(cols[8] ?? 0) || 0,
        minStockLevel: Number(cols[9] ?? 5) || 5,
        barcode: cols[10] || "",
      });
    }
    setParsedRows(rows);
  };

  const handleRunImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setImportSummary("");
    let imported = 0;
    let failed = 0;
    const defaultCatId = categories[0]?.id || products[0]?.categoryId || "";

    for (const row of parsedRows) {
      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === row.category.trim().toLowerCase()
      );
      const chosenCatId = matchedCat?.id || defaultCatId;
      if (!row.sku || !row.name || !chosenCatId) {
        failed++;
        continue;
      }
      try {
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: row.sku,
            name: row.name,
            categoryId: chosenCatId,
            unit: row.unit,
            hsnCode: row.hsnCode,
            gstPercent: row.gstPercent,
            purchasePrice: row.purchasePrice,
            sellingPrice: row.sellingPrice,
            stockQty: row.stockQty,
            minStockLevel: row.minStockLevel,
            barcode: row.barcode || null,
          }),
        });
        if (res.ok) imported++;
        else failed++;
      } catch {
        failed++;
      }
    }

    setImporting(false);
    setImportSummary(`Imported ${imported}, Failed ${failed}`);
    setParsedRows([]);
    loadProducts();
  };

  const handleAddMeta = async (
    e: React.FormEvent,
    type: "category" | "brand"
  ) => {
    e.preventDefault();
    const rawName = (type === "category" ? newCatName : newBrandName).trim();
    if (!rawName) return;
    setMetaBusy(true);
    setMetaError("");
    try {
      const res = await fetch("/api/meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, name: rawName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMetaError(data.error || `Failed to add ${type}`);
        return;
      }
      if (type === "category") setNewCatName("");
      else setNewBrandName("");
      await loadMeta();
    } finally {
      setMetaBusy(false);
    }
  };

  const handleDeleteMeta = async (
    type: "category" | "brand",
    id: string
  ) => {
    setMetaBusy(true);
    setMetaError("");
    try {
      const res = await fetch(
        `/api/meta?type=${type}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMetaError(data.error || `Cannot delete ${type}`);
        return;
      }
      await loadMeta();
    } finally {
      setMetaBusy(false);
    }
  };

  const labelBarcode = labelItem ? labelItem.barcode || labelItem.sku : "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          Items &amp; Inventory
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setMetaError("");
              setMetaOpen(true);
            }}
          >
            <Tags className="w-4 h-4" />
            <span>Categories &amp; Brands</span>
          </Button>
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setParsedRows([]);
              setImportSummary("");
              setImportOpen(true);
            }}
          >
            <Upload className="w-4 h-4" />
            <span>Import CSV</span>
          </Button>
          <Button onClick={openAddDialog}>
            <Plus className="w-4 h-4" />
            <span>Add New Item</span>
          </Button>
        </div>
      </div>

      <Card className="print:hidden">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {(["all", "low", "out"] as const).map((f) => (
              <Button
                key={f}
                size="sm"
                variant={filter === f ? "primary" : "outline"}
                onClick={() => setFilter(f)}
              >
                {f === "all"
                  ? "All Items"
                  : f === "low"
                  ? "Low Stock"
                  : "Out of Stock"}
              </Button>
            ))}
          </div>
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, SKU, barcode..."
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item / SKU</TableHead>
                <TableHead>Category / Brand</TableHead>
                <TableHead>Buy / Sell / GST</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      SKU: {p.sku} • HSN: {p.hsnCode}
                      {p.barcode ? ` • Barcode: ${p.barcode}` : ""}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {p.category?.name}
                    <div className="text-slate-400">{p.brand?.name ?? "-"}</div>
                  </TableCell>
                  <TableCell className="text-xs">
                    <div>Buy: {formatINR(p.purchasePrice)}</div>
                    <div className="font-semibold text-primary-900">
                      Sell: {formatINR(p.sellingPrice)} ({p.gstPercent}% GST)
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.stockQty <= 0
                          ? "danger"
                          : p.stockQty <= p.minStockLevel
                          ? "warning"
                          : "success"
                      }
                    >
                      {p.stockQty} {p.unit}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setLabelItem(p)}
                      title="Print Barcode Label"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Label</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDialog(p)}
                      title="Edit Item"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAdjustItem(p)}
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      <span>Adjust</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(p.id)}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add / Edit Item Dialog */}
      <Dialog
        open={itemDialogOpen}
        onClose={() => {
          setItemDialogOpen(false);
          setEditingItem(null);
        }}
        title={editingItem ? `Edit Item — ${editingItem.name}` : "Add New Item"}
      >
        <form onSubmit={handleSaveItem} className="space-y-3">
          {formError && (
            <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Item Name *
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">SKU *</label>
              <Input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Barcode
              </label>
              <Input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                HSN Code
              </label>
              <Input
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">GST %</label>
              <Select
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
              >
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Unit</label>
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="pcs">Pieces (pcs)</option>
                <option value="pc">Piece (pc)</option>
                <option value="meter">Meter</option>
                <option value="box">Box</option>
                <option value="3m length">3m length</option>
                <option value="bag">Bag</option>
                <option value="kg">Kg</option>
                <option value="set">Set</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Category *
              </label>
              <Select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                <option value="">Select...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Brand</label>
              <Select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
              >
                <option value="">None</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Supplier
              </label>
              <Select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Purchase Price (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Selling Price (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!editingItem && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Opening Stock
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                />
              </div>
            )}
            <div className={editingItem ? "col-span-2" : ""}>
              <label className="block text-xs font-semibold mb-1">
                Min Stock Alert
              </label>
              <Input
                type="number"
                step="0.01"
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" disabled={saving} className="w-full">
            {saving ? "Saving..." : editingItem ? "Update Item" : "Save Item"}
          </Button>
        </form>
      </Dialog>

      {/* Adjust Stock Dialog */}
      <Dialog
        open={Boolean(adjustItem)}
        onClose={() => setAdjustItem(null)}
        title={`Adjust Stock — ${adjustItem?.name ?? ""}`}
      >
        <form onSubmit={handleAdjust} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Movement Type
              </label>
              <Select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value)}
              >
                <option value="IN">Stock In (+)</option>
                <option value="OUT">Stock Out (-)</option>
                <option value="ADJUST">Manual Adjustment (+/-)</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Quantity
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
            <label className="block text-xs font-semibold mb-1">Reason *</label>
            <Input
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Damaged on site / New stock"
            />
          </div>
          <Button type="submit" className="w-full">
            Update Stock
          </Button>
        </form>
      </Dialog>

      {/* Bulk CSV Import Dialog */}
      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Items via CSV"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <span className="text-slate-600">
              Need the column format? Download the sample CSV template.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadTemplate}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV Template</span>
            </Button>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Select CSV File
            </label>
            <input
              type="file"
              accept=".csv"
              onChange={handleCsvFileChange}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white hover:file:bg-slate-50"
            />
          </div>

          {parsedRows.length > 0 && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 font-semibold">
              Ready to import {parsedRows.length} product rows.
            </div>
          )}

          {importSummary && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
              {importSummary}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              disabled={importing || parsedRows.length === 0}
              onClick={handleRunImport}
            >
              {importing
                ? "Importing..."
                : `Import ${parsedRows.length} Items`}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Barcode Label Dialog */}
      <Dialog
        open={Boolean(labelItem)}
        onClose={() => setLabelItem(null)}
        title={`Barcode Label — ${labelItem?.sku ?? ""}`}
        maxWidth="max-w-sm"
      >
        {labelItem && (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center space-y-2 bg-white">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Agrawal Traders
              </div>
              <div className="font-heading font-bold text-sm text-slate-900">
                {labelItem.name}
              </div>
              <div className="flex justify-center py-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${encodeURIComponent(
                    labelBarcode
                  )}&scale=2&height=12&includetext`}
                  alt={`Barcode ${labelBarcode}`}
                  className="max-w-full h-auto"
                />
              </div>
              <div className="text-xs text-slate-500 font-mono">
                {labelBarcode}
              </div>
              <div className="text-base font-bold text-primary-900">
                {formatINR(labelItem.sellingPrice)} / {labelItem.unit}
              </div>
            </div>

            <div className="flex justify-end gap-2 print:hidden">
              <Button variant="outline" onClick={() => setLabelItem(null)}>
                Close
              </Button>
              <Button variant="accent" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                <span>Print Label</span>
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Categories & Brands Manager Dialog */}
      <Dialog
        open={metaOpen}
        onClose={() => setMetaOpen(false)}
        title="Manage Categories & Brands"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4 text-xs">
          {metaError && (
            <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-rose-700 font-medium">
              {metaError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Categories */}
            <div className="border border-slate-200 rounded-xl p-3 space-y-3">
              <div className="font-heading font-semibold text-sm text-slate-900">
                Categories ({categories.length})
              </div>
              <form
                onSubmit={(e) => handleAddMeta(e, "category")}
                className="flex gap-1.5"
              >
                <Input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category..."
                  required
                />
                <Button type="submit" size="sm" disabled={metaBusy}>
                  Add
                </Button>
              </form>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-800 truncate">{c.name}</span>
                    <button
                      type="button"
                      disabled={metaBusy}
                      onClick={() => handleDeleteMeta("category", c.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Brands */}
            <div className="border border-slate-200 rounded-xl p-3 space-y-3">
              <div className="font-heading font-semibold text-sm text-slate-900">
                Brands ({brands.length})
              </div>
              <form
                onSubmit={(e) => handleAddMeta(e, "brand")}
                className="flex gap-1.5"
              >
                <Input
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="New brand..."
                  required
                />
                <Button type="submit" size="sm" disabled={metaBusy}>
                  Add
                </Button>
              </form>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {brands.map((b) => (
                  <div
                    key={b.id}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-800 truncate">{b.name}</span>
                    <button
                      type="button"
                      disabled={metaBusy}
                      onClick={() => handleDeleteMeta("brand", b.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete brand"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
