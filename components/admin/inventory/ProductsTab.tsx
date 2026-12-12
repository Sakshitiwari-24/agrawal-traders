"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  FolderTree,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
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

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  hsnCode: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  gstPercent: number;
  stockQty: number;
  minStockLevel: number;
  imageUrl: string | null;
  description: string | null;
  isActive: boolean;
  categoryId: string;
  brandId: string | null;
  supplierId: string | null;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
}

export function ProductsTab({
  onSwitchTab,
}: {
  onSwitchTab?: (tab: "brands" | "categories") => void;
}) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<MetaOption[]>([]);
  const [brands, setBrands] = useState<MetaOption[]>([]);
  const [suppliers, setSuppliers] = useState<MetaOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in" | "low" | "out">(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  // Add/Edit Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");

  // Form fields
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
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [bannerMsg, setBannerMsg] = useState("");

  // Import / Export Dialog
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState("");
  const [importPreview, setImportPreview] = useState<{
    totalRows: number;
    validCount: number;
    errorCount: number;
    preview: {
      rowNumber: number;
      sku: string;
      name: string;
      category: string;
      sellingPrice: number;
      openingStock: number;
      errors: string[];
    }[];
    errors: { rowNumber: number; sku: string; name: string; errors: string[] }[];
  } | null>(null);
  const [importResult, setImportResult] = useState<{
    created: number;
    updated: number;
    skipped: number;
    failed: number;
    errors: { rowNumber: number; sku: string; name: string; errors: string[] }[];
  } | null>(null);

  const exportUrl = (format: "csv" | "xlsx") => {
    const params = new URLSearchParams({ format });
    if (query.trim()) params.set("q", query.trim());
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (brandFilter) params.set("brandId", brandFilter);
    if (statusFilter === "active") params.set("includeInactive", "false");
    return `/api/products/export?${params.toString()}`;
  };

  const handlePreviewImport = async () => {
    if (!importFile) {
      setImportError("Please select a .csv or .xlsx file.");
      return;
    }
    setImportLoading(true);
    setImportError("");
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("mode", "preview");
      const res = await fetch("/api/products/import", {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImportError(json.error || "Preview failed");
        return;
      }
      setImportPreview(json);
    } catch {
      setImportError("Network error while validating import file.");
    } finally {
      setImportLoading(false);
    }
  };

  const handleCommitImport = async () => {
    if (!importFile) return;
    setImportLoading(true);
    setImportError("");
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("mode", "commit");
      const res = await fetch("/api/products/import", {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImportError(json.error || "Import failed");
        return;
      }
      setImportResult(json);
      setImportPreview(null);
      setBannerMsg(
        `Import complete: ${json.created} created, ${json.updated} updated, ${json.failed} failed.`
      );
      await loadAll();
    } catch {
      setImportError("Network error while importing products.");
    } finally {
      setImportLoading(false);
    }
  };

  const downloadErrorCsv = (
    errors: { rowNumber: number; sku: string; name: string; errors: string[] }[]
  ) => {
    const header = "RowNumber,SKU,Name,Errors\n";
    const body = errors
      .map(
        (e) =>
          `${e.rowNumber},"${e.sku.replace(/"/g, '""')}","${e.name.replace(/"/g, '""')}","${e.errors.join("; ").replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "product-import-errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, mRes] = await Promise.all([
        fetch("/api/products?includeInactive=true"),
        fetch("/api/meta"),
      ]);
      if (pRes.ok) {
        const pData = await pRes.json();
        setProducts(pData.products ?? []);
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        setCategories(mData.categories ?? []);
        setBrands(mData.brands ?? []);
        setSuppliers(mData.suppliers ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter && p.categoryId !== categoryFilter) return false;
      if (brandFilter && p.brandId !== brandFilter) return false;
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "inactive" && p.isActive) return false;
      if (stockFilter === "in" && !(p.stockQty > p.minStockLevel)) return false;
      if (
        stockFilter === "low" &&
        !(p.stockQty > 0 && p.stockQty <= p.minStockLevel)
      ) {
        return false;
      }
      if (stockFilter === "out" && p.stockQty > 0) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !(p.barcode && p.barcode.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [
    products,
    query,
    categoryFilter,
    brandFilter,
    stockFilter,
    statusFilter,
  ]);

  const openAdd = () => {
    setEditing(null);
    setFormError("");
    setName("");
    setSku("");
    setBarcode("");
    setHsnCode("3917");
    setGstPercent("18");
    setUnit("pcs");
    setCategoryId(categories[0]?.id ?? "");
    setBrandId("");
    setSupplierId("");
    setPurchasePrice("0");
    setSellingPrice("0");
    setStockQty("0");
    setMinStockLevel("5");
    setImageUrl("");
    setDescription("");
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEdit = (p: ProductRow) => {
    setEditing(p);
    setFormError("");
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode ?? "");
    setHsnCode(p.hsnCode || "3917");
    setGstPercent(String(p.gstPercent ?? 18));
    setUnit(p.unit || "pcs");
    setCategoryId(p.categoryId || categories[0]?.id || "");
    setBrandId(p.brandId ?? "");
    setSupplierId(p.supplierId ?? "");
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setMinStockLevel(String(p.minStockLevel));
    setImageUrl(p.imageUrl ?? "");
    setDescription(p.description ?? "");
    setIsActive(p.isActive);
    setDialogOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Image upload failed");
      } else if (data.url) {
        setImageUrl(data.url);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCat = categoryId || categories[0]?.id;
    if (!chosenCat) {
      setFormError("Please select a category.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...(editing ? { id: editing.id } : { stockQty: Number(stockQty) }),
        name,
        sku,
        barcode: barcode.trim() || null,
        hsnCode: hsnCode.trim() || "3917",
        gstPercent: Number(gstPercent),
        unit,
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        minStockLevel: Number(minStockLevel),
        categoryId: chosenCat,
        brandId: brandId || null,
        supplierId: supplierId || null,
        imageUrl: imageUrl.trim() || null,
        description: description.trim() || null,
        isActive,
      };

      const res = await fetch("/api/products", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFormError(err.error || "Failed to save product");
        return;
      }

      setDialogOpen(false);
      setEditing(null);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p: ProductRow) => {
    const nextActive = !p.isActive;
    setProducts((prev) =>
      prev.map((row) =>
        row.id === p.id ? { ...row, isActive: nextActive } : row
      )
    );
    await fetch("/api/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_active",
        id: p.id,
        isActive: nextActive,
      }),
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBannerMsg("");
    try {
      const res = await fetch(`/api/products?id=${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBannerMsg(
          data.archived
            ? `Archived "${deleteTarget.name}" (marked Inactive because it has transaction history).`
            : `Deleted "${deleteTarget.name}".`
        );
        setDeleteTarget(null);
        await loadAll();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Searchable product catalogue with image upload, stock status badges, and active/inactive controls
        </p>
        <div className="flex flex-wrap gap-2">
          {onSwitchTab && (
            <>
              <Button variant="outline" size="sm" onClick={() => onSwitchTab("categories")}>
                <FolderTree className="w-4 h-4" />
                <span>Manage Categories</span>
              </Button>
              <Button variant="outline" size="sm" onClick={() => onSwitchTab("brands")}>
                <Tag className="w-4 h-4" />
                <span>Manage Brands</span>
              </Button>
            </>
          )}
          <a href={exportUrl("csv")}>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </Button>
          </a>
          <a href={exportUrl("xlsx")}>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4" />
              <span>Export XLSX</span>
            </Button>
          </a>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setImportOpen(true);
              setImportFile(null);
              setImportPreview(null);
              setImportResult(null);
              setImportError("");
            }}
          >
            <Upload className="w-4 h-4" />
            <span>Import</span>
          </Button>
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </Button>
        </div>
      </div>

      {bannerMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {bannerMsg}
        </div>
      )}

      <Card>
        <CardHeader className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, SKU, or barcode..."
              className="pl-9"
            />
          </div>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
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
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(e.target.value as "all" | "in" | "low" | "out")
              }
            >
              <option value="all">All Stock</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "all" | "active" | "inactive"
                )
              }
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading products...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No products match your filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category / Brand</TableHead>
                  <TableHead>Buy / Sell / GST</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => {
                  const stockStatus =
                    p.stockQty <= 0
                      ? {
                          label: "Out of Stock",
                          cls: "bg-red-100 text-red-700",
                        }
                      : p.stockQty <= p.minStockLevel
                      ? {
                          label: "Low Stock",
                          cls: "bg-orange-100 text-orange-800",
                        }
                      : {
                          label: "In Stock",
                          cls: "bg-emerald-100 text-emerald-800",
                        };

                  return (
                    <TableRow
                      key={p.id}
                      className={!p.isActive ? "opacity-60 bg-slate-50/70" : ""}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">
                              {p.name}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {p.sku} • HSN {p.hsnCode}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium text-slate-800">
                          {p.category?.name}
                        </div>
                        <div className="text-slate-400">
                          {p.brand?.name ?? "No brand"}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="text-slate-500">
                          Buy: {formatINR(p.purchasePrice)}
                        </div>
                        <div className="font-semibold text-primary-900">
                          Sell: {formatINR(p.sellingPrice)} ({p.gstPercent}% GST)
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-xs font-bold text-slate-900 tabular-nums">
                            {p.stockQty} {p.unit}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${stockStatus.cls}`}
                          >
                            {stockStatus.label}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.isActive}
                          onClick={() => handleToggleActive(p)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                            p.isActive
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              p.isActive ? "bg-white" : "bg-slate-500"
                            }`}
                          />
                          {p.isActive ? "Active" : "Inactive"}
                        </button>
                      </TableCell>
                      <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Product Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit Product — ${editing.name}` : "Add New Product"}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3">
          {formError && (
            <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          {/* Image Upload & Preview */}
          <div className="flex items-center gap-4 p-3 rounded-xl border border-slate-200 bg-slate-50">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt="Product preview"
                className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-lg border border-dashed border-slate-300 bg-white text-slate-400 flex items-center justify-center shrink-0">
                <ImagePlus className="w-5 h-5" />
              </div>
            )}
            <div className="flex-1 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Product Image
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageUpload}
                className="block w-full text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white hover:file:bg-slate-100"
              />
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={
                  uploading ? "Uploading image..." : "Or paste image URL..."
                }
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Product Name *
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

          <div className="grid grid-cols-3 gap-3">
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
            {!editing && (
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
            <div className={editing ? "col-span-2" : ""}>
              <label className="block text-xs font-semibold mb-1">
                Min Stock Level
              </label>
              <Input
                type="number"
                step="0.01"
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Description
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional specs or notes"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Active (visible in POS &amp; Customer Catalogue)</span>
          </label>

          <Button
            type="submit"
            disabled={saving || uploading}
            className="w-full"
          >
            {saving
              ? "Saving..."
              : editing
              ? "Update Product"
              : "Save Product"}
          </Button>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Product"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-700">
              Are you sure you want to delete{" "}
              <strong className="text-slate-900">{deleteTarget.name}</strong> (
              <span className="font-mono">{deleteTarget.sku}</span>)?
            </p>
            <p className="text-[11px] text-slate-500">
              If this item already appears on sales or purchases, it will be archived (marked Inactive) to preserve billing history.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Bulk Import Products Dialog */}
      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Products (CSV / XLSX)"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
            <div>
              Match existing products by <strong>SKU</strong> (updates) or create new.
              Missing Categories/Brands are auto-created (case-insensitive). Opening stock
              creates Stock Movements. Max 5 MB / 5,000 rows.
            </div>
            <a
              href="/api/products/import?template=1"
              className="font-semibold text-primary-800 hover:underline whitespace-nowrap"
            >
              Download Sample Template (CSV)
            </a>
          </div>

          {importError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700 font-medium">
              {importError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => {
                setImportFile(e.target.files?.[0] || null);
                setImportPreview(null);
                setImportResult(null);
                setImportError("");
              }}
              className="text-xs text-slate-600"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={!importFile || importLoading}
              onClick={handlePreviewImport}
            >
              {importLoading ? "Validating..." : "Preview & Validate"}
            </Button>
          </div>

          {importPreview && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-slate-100 font-semibold">
                  Total: {importPreview.totalRows}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                  Valid: {importPreview.validCount}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 font-semibold">
                  Errors: {importPreview.errorCount}
                </span>
              </div>

              <div className="max-h-64 overflow-auto border border-slate-200 rounded-xl">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead>Validation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importPreview.preview.map((r) => (
                      <TableRow
                        key={r.rowNumber}
                        className={r.errors.length > 0 ? "bg-rose-50/70" : ""}
                      >
                        <TableCell className="text-xs">{r.rowNumber}</TableCell>
                        <TableCell className="font-mono text-xs">{r.sku}</TableCell>
                        <TableCell className="text-xs">{r.name}</TableCell>
                        <TableCell className="text-xs">{r.category}</TableCell>
                        <TableCell className="text-right text-xs">
                          {r.sellingPrice}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {r.openingStock}
                        </TableCell>
                        <TableCell className="text-xs">
                          {r.errors.length === 0 ? (
                            <span className="text-emerald-700 font-semibold">OK</span>
                          ) : (
                            <span className="text-rose-700 font-medium">
                              {r.errors.join(", ")}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-end gap-2">
                {importPreview.errors.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadErrorCsv(importPreview.errors)}
                  >
                    Download Error CSV
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={importPreview.validCount === 0 || importLoading}
                  onClick={handleCommitImport}
                >
                  {importLoading
                    ? "Importing..."
                    : `Confirm Import (${importPreview.validCount} valid rows)`}
                </Button>
              </div>
            </div>
          )}

          {importResult && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-xs text-emerald-900">
              <p className="font-bold">Import Completed</p>
              <p>
                Created: <strong>{importResult.created}</strong> · Updated:{" "}
                <strong>{importResult.updated}</strong> · Skipped/Failed:{" "}
                <strong>{importResult.failed}</strong>
              </p>
              {importResult.errors.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadErrorCsv(importResult.errors)}
                >
                  Download Failed Rows CSV
                </Button>
              )}
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
