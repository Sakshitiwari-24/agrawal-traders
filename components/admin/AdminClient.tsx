"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FolderTree,
  MessageSquare,
  Package,
  Plus,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  Attribute,
  Brand,
  BulkEnquiry,
  Category,
  Enquiry,
  EnquiryStatus,
  Product,
  ShopSettings,
  Unit,
} from "@/types/database";

type AdminTab =
  | "dashboard"
  | "products"
  | "import"
  | "taxonomy"
  | "enquiries"
  | "settings";

interface ParsedImportRow {
  rowNum: number;
  name: string;
  sku: string;
  category_slug: string;
  brand_slug: string;
  unit_slug: string;
  in_stock: boolean;
  error?: string;
}

export function AdminClient({
  initialProducts,
  initialCategories,
  initialBrands,
  initialAttributes,
  initialUnits,
  initialEnquiries,
  initialBulkEnquiries,
  initialSettings,
  isDemoMode,
}: {
  initialProducts: Product[];
  initialCategories: Category[];
  initialBrands: Brand[];
  initialAttributes: Attribute[];
  initialUnits: Unit[];
  initialEnquiries: Enquiry[];
  initialBulkEnquiries: BulkEnquiry[];
  initialSettings: ShopSettings;
  isDemoMode: boolean;
}) {
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [brands, setBrands] = useState<Brand[]>(initialBrands);
  const [attributes, setAttributes] = useState<Attribute[]>(initialAttributes);
  const [enquiries, setEnquiries] = useState<Enquiry[]>(initialEnquiries);
  const [bulkEnquiries, setBulkEnquiries] = useState<BulkEnquiry[]>(initialBulkEnquiries);
  const [settings, setSettings] = useState<ShopSettings>(initialSettings);

  // Product filters & bulk selection
  const [prodSearch, setProdSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newProdName, setNewProdName] = useState("");
  const [newProdSku, setNewProdSku] = useState("");
  const [newProdCat, setNewProdCat] = useState(initialCategories[0]?.id ?? "");
  const [newProdBrand, setNewProdBrand] = useState(initialBrands[0]?.id ?? "");
  const [newProdUnit, setNewProdUnit] = useState(initialUnits[0]?.id ?? "");

  // Taxonomy forms
  const [newCatName, setNewCatName] = useState("");
  const [newCatParent, setNewCatParent] = useState("");
  const [newBrandName, setNewBrandName] = useState("");
  const [newAttrName, setNewAttrName] = useState("");
  const [newAttrCat, setNewAttrCat] = useState(initialCategories[0]?.id ?? "");

  // Bulk import state
  const [importRows, setImportRows] = useState<ParsedImportRow[]>([]);
  const [importMsg, setImportMsg] = useState("");
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const outOfStockCount = products.filter((p) => !p.in_stock).length;
  const topProducts = useMemo(
    () =>
      [...products]
        .sort((a, b) => b.popularity_score - a.popularity_score)
        .slice(0, 5),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q) ||
        (p.brand?.name ?? "").toLowerCase().includes(q)
    );
  }, [products, prodSearch]);

  const toggleStock = (id: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, in_stock: !p.in_stock } : p))
    );
    notify("Stock status updated.");
  };

  const applyBulkAction = (action: "in_stock" | "out_of_stock" | "featured") => {
    if (selectedIds.length === 0) return;
    setProducts((prev) =>
      prev.map((p) => {
        if (!selectedIds.includes(p.id)) return p;
        if (action === "in_stock") return { ...p, in_stock: true };
        if (action === "out_of_stock") return { ...p, in_stock: false };
        return { ...p, is_featured: !p.is_featured };
      })
    );
    setSelectedIds([]);
    notify(`Updated ${selectedIds.length} selected product(s).`);
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) return;
    const cat = categories.find((c) => c.id === newProdCat);
    const brand = brands.find((b) => b.id === newProdBrand) ?? null;
    const unit = initialUnits.find((u) => u.id === newProdUnit) ?? null;
    const slug = `${newProdName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;

    const created: Product = {
      id: `p-${Date.now()}`,
      name: newProdName.trim(),
      name_hi: null,
      slug,
      sku: newProdSku.trim() || null,
      category_id: newProdCat,
      brand_id: brand?.id ?? null,
      unit_id: unit?.id ?? null,
      description: "",
      description_hi: null,
      specs: {},
      mrp: null,
      selling_price: null,
      base_price: null,
      price_mode: "ask",
      show_price: false,
      in_stock: true,
      is_featured: false,
      is_new: true,
      is_bestseller: false,
      popularity_score: 50,
      is_placeholder_image: true,
      bought_together_ids: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      category: cat,
      brand,
      unit,
      images: [],
      variants: [],
    };
    setProducts((prev) => [created, ...prev]);
    setNewProdName("");
    setNewProdSku("");
    notify("Product added!");
  };

  const handleDeleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    notify("Product deleted.");
  };

  // CSV / Excel Bulk Import
  const downloadTemplate = () => {
    const csv =
      "name,sku,category_slug,brand_slug,unit_slug,in_stock\n" +
      "Astral CPVC Elbow 25mm,AST-EL25,pipe-fittings,astral,piece,true\n" +
      "Kajaria Floor Tile 600x600,KAJ-FL60,floor-vitrified-tiles,kajaria,box,true\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agrawal-traders-product-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const validateImportRows = (rawRows: Record<string, unknown>[]) => {
    const catSlugs = new Set(categories.map((c) => c.slug));
    const parsed: ParsedImportRow[] = rawRows.map((r, i) => {
      const name = String(r.name ?? "").trim();
      const sku = String(r.sku ?? "").trim();
      const category_slug = String(r.category_slug ?? "").trim();
      const brand_slug = String(r.brand_slug ?? "").trim();
      const unit_slug = String(r.unit_slug ?? "piece").trim();
      const in_stock = String(r.in_stock ?? "true").toLowerCase() !== "false";

      let error = "";
      if (name.length < 2) error = "Name required";
      else if (!catSlugs.has(category_slug)) error = `Unknown category: ${category_slug}`;

      return {
        rowNum: i + 1,
        name,
        sku,
        category_slug,
        brand_slug,
        unit_slug,
        in_stock,
        error: error || undefined,
      };
    });
    setImportRows(parsed);
    setImportMsg("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.endsWith(".csv")) {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => validateImportRows(res.data),
      });
    } else {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      validateImportRows(json);
    }
  };

  const commitImport = () => {
    const valid = importRows.filter((r) => !r.error);
    if (valid.length === 0) return;

    const imported: Product[] = valid.map((r, idx) => {
      const cat = categories.find((c) => c.slug === r.category_slug)!;
      const brand = brands.find((b) => b.slug === r.brand_slug) ?? null;
      const unit = initialUnits.find((u) => u.slug === r.unit_slug) ?? initialUnits[0];
      return {
        id: `imp-${Date.now()}-${idx}`,
        name: r.name,
        name_hi: null,
        slug: `${r.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
        sku: r.sku || null,
        category_id: cat.id,
        brand_id: brand?.id ?? null,
        unit_id: unit.id,
        description: "",
        description_hi: null,
        specs: {},
        mrp: null,
        selling_price: null,
        base_price: null,
        price_mode: "ask",
        show_price: false,
        in_stock: r.in_stock,
        is_featured: false,
        is_new: true,
        is_bestseller: false,
        popularity_score: 50,
        is_placeholder_image: true,
        bought_together_ids: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        category: cat,
        brand,
        unit,
        images: [],
        variants: [],
      };
    });

    setProducts((prev) => [...imported, ...prev]);
    setImportMsg(`Imported ${imported.length} valid product(s)!`);
    setImportRows([]);
  };

  const exportEnquiriesCsv = () => {
    const header = "ID,Name,Phone,Type,Message,Status,Source,Date\n";
    const body = enquiries
      .map(
        (e) =>
          `"${e.id}","${e.customer_name}","${e.phone}","${e.customer_type}","${(
            e.message ?? ""
          ).replace(/"/g, '""')}","${e.status}","${e.source}","${e.created_at}"`
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agrawal-traders-enquiries.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: AdminTab; label: string; icon: React.ElementType }[] = [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "products", label: "Products", icon: Package },
    { id: "import", label: "Bulk Import", icon: FileSpreadsheet },
    { id: "taxonomy", label: "Categories & Brands", icon: FolderTree },
    { id: "enquiries", label: "Enquiries & BOQ", icon: MessageSquare },
    { id: "settings", label: "Shop Settings", icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
            {settings.shop_name} — Admin Panel
          </h1>
          <p className="text-xs text-slate-500">
            {isDemoMode
              ? "Demo Mode active (connect Supabase in .env.local for live cloud persistence)"
              : "Connected to Supabase"}
          </p>
        </div>
        <Link
          href="/"
          className="text-sm font-semibold text-primary-800 hover:underline"
        >
          ← View Storefront
        </Link>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setTab(tItem.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === tItem.id
                ? "bg-primary-800 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <tItem.icon className="w-4 h-4" />
            <span>{tItem.label}</span>
          </button>
        ))}
      </div>

      {/* DASHBOARD */}
      {tab === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Total Products</p>
              <p className="font-heading text-3xl font-bold text-primary-900">
                {products.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Out of Stock</p>
              <p className="font-heading text-3xl font-bold text-red-600">
                {outOfStockCount}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Enquiries This Week</p>
              <p className="font-heading text-3xl font-bold text-emerald-700">
                {enquiries.length + bulkEnquiries.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Categories / Brands</p>
              <p className="font-heading text-3xl font-bold text-slate-800">
                {categories.length} / {brands.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-heading font-bold text-lg text-slate-900 mb-3">
              Top Enquired / Popular Products
            </h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {topProducts.map((p) => (
                <li key={p.id} className="py-2.5 flex justify-between">
                  <span className="font-medium text-slate-800">{p.name}</span>
                  <span className="text-xs text-slate-500">
                    {p.brand?.name} • {p.category?.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddProduct}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <input
              type="text"
              required
              placeholder="New Product Name *"
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm lg:col-span-2"
            />
            <input
              type="text"
              placeholder="SKU"
              value={newProdSku}
              onChange={(e) => setNewProdSku(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={newProdCat}
              onChange={(e) => setNewProdCat(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={newProdBrand}
              onChange={(e) => setNewProdBrand(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 bg-primary-800 text-white font-semibold px-4 py-2 rounded-lg text-sm"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <input
                type="search"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search products or SKU..."
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64"
              />
              {selectedIds.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">{selectedIds.length} selected:</span>
                  <button
                    type="button"
                    onClick={() => applyBulkAction("in_stock")}
                    className="bg-emerald-600 text-white px-2.5 py-1 rounded"
                  >
                    Mark In Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkAction("out_of_stock")}
                    className="bg-red-600 text-white px-2.5 py-1 rounded"
                  >
                    Mark Out of Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkAction("featured")}
                    className="bg-amber-600 text-white px-2.5 py-1 rounded"
                  >
                    Toggle Featured
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3 w-8"></th>
                    <th className="p-3">Product</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Brand</th>
                    <th className="p-3">Stock</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                      </td>
                      <td className="p-3 font-medium text-slate-900">{p.name}</td>
                      <td className="p-3 text-slate-500">{p.sku ?? "-"}</td>
                      <td className="p-3">{p.category?.name ?? "-"}</td>
                      <td className="p-3">{p.brand?.name ?? "-"}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => toggleStock(p.id)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            p.in_stock
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {p.in_stock ? "In Stock" : "Out of Stock"}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="text-red-600 hover:bg-red-50 p-1.5 rounded"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* BULK CSV / EXCEL IMPORT */}
      {tab === "import" && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-bold text-lg text-slate-900">
                Bulk Upload Products (CSV / Excel)
              </h2>
              <p className="text-xs text-slate-500">
                Download the template, fill in your products, and upload to preview &amp; validate before importing.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-2 border border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2 rounded-lg text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              Download CSV Template
            </button>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 cursor-pointer hover:bg-slate-50">
            <Upload className="w-7 h-7 text-primary-800 mb-2" />
            <span className="text-sm font-semibold text-slate-700">
              Click to select .csv or .xlsx file
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {importMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
              {importMsg}
            </div>
          )}

          {importRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">
                  Preview: {importRows.filter((r) => !r.error).length} valid /{" "}
                  {importRows.filter((r) => r.error).length} error(s)
                </span>
                <button
                  type="button"
                  onClick={commitImport}
                  className="bg-primary-800 text-white text-xs font-semibold px-4 py-2 rounded-lg"
                >
                  Import Valid Rows
                </button>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="p-2">Row</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Category</th>
                      <th className="p-2">Brand</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importRows.map((r) => (
                      <tr key={r.rowNum} className={r.error ? "bg-red-50" : ""}>
                        <td className="p-2">{r.rowNum}</td>
                        <td className="p-2">{r.name}</td>
                        <td className="p-2">{r.category_slug}</td>
                        <td className="p-2">{r.brand_slug}</td>
                        <td className="p-2 font-semibold">
                          {r.error ? (
                            <span className="text-red-700">{r.error}</span>
                          ) : (
                            <span className="text-emerald-700">Valid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CATEGORIES, BRANDS & ATTRIBUTES */}
      {tab === "taxonomy" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-heading font-bold text-slate-900">Categories ({categories.length})</h2>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Category Name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <select
                value={newCatParent}
                onChange={(e) => setNewCatParent(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="">Top-Level Department</option>
                {categories
                  .filter((c) => !c.parent_id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      Under {c.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!newCatName.trim()) return;
                  setCategories((prev) => [
                    ...prev,
                    {
                      id: `cat-${Date.now()}`,
                      name: newCatName.trim(),
                      name_hi: null,
                      slug: newCatName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                      parent_id: newCatParent || null,
                      image_url: "/images/cat-tools.jpg",
                      description: null,
                      sort_order: prev.length + 1,
                      created_at: new Date().toISOString(),
                    },
                  ]);
                  setNewCatName("");
                  notify("Category added.");
                }}
                className="w-full bg-primary-800 text-white text-xs font-semibold py-2 rounded-lg"
              >
                Add Category
              </button>
            </div>
            <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {categories.map((c) => (
                <li key={c.id} className="py-1.5 flex justify-between">
                  <span>{c.parent_id ? "↳ " : ""}{c.name}</span>
                  <span className="text-slate-400">#{c.sort_order}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-heading font-bold text-slate-900">Brands ({brands.length})</h2>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Brand Name"
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBrandName.trim()) return;
                  setBrands((prev) => [
                    ...prev,
                    {
                      id: `b-${Date.now()}`,
                      name: newBrandName.trim(),
                      slug: newBrandName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                      logo_url: null,
                      description: null,
                      is_featured: true,
                      created_at: new Date().toISOString(),
                    },
                  ]);
                  setNewBrandName("");
                  notify("Brand added.");
                }}
                className="bg-primary-800 text-white text-xs font-semibold px-3 rounded-lg"
              >
                Add
              </button>
            </div>
            <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {brands.map((b) => (
                <li key={b.id} className="py-1.5">{b.name}</li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-heading font-bold text-slate-900">Attributes ({attributes.length})</h2>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Attribute Name (e.g. Finish)"
                value={newAttrName}
                onChange={(e) => setNewAttrName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <select
                value={newAttrCat}
                onChange={(e) => setNewAttrCat(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!newAttrName.trim()) return;
                  setAttributes((prev) => [
                    ...prev,
                    {
                      id: `attr-${Date.now()}`,
                      category_id: newAttrCat,
                      name: newAttrName.trim(),
                      slug: newAttrName.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
                      input_type: "select",
                      unit: null,
                      is_filterable: true,
                      sort_order: prev.length + 1,
                    },
                  ]);
                  setNewAttrName("");
                  notify("Attribute added.");
                }}
                className="w-full bg-primary-800 text-white text-xs font-semibold py-2 rounded-lg"
              >
                Add Attribute
              </button>
            </div>
            <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {attributes.map((a) => (
                <li key={a.id} className="py-1.5 flex justify-between">
                  <span>{a.name}</span>
                  <span className="text-slate-400">{a.input_type}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ENQUIRIES & BULK BOQ */}
      {tab === "enquiries" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-heading font-bold text-slate-900">
                Customer Enquiries ({enquiries.length})
              </h2>
              <button
                type="button"
                onClick={exportEnquiriesCsv}
                className="inline-flex items-center gap-1.5 bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
            {enquiries.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                No enquiries recorded yet. Submit one from Contact or Enquiry Cart to see it here.
              </p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Message</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enquiries.map((e) => (
                    <tr key={e.id}>
                      <td className="p-3 font-medium">{e.customer_name}</td>
                      <td className="p-3">{e.phone}</td>
                      <td className="p-3">{e.customer_type}</td>
                      <td className="p-3 max-w-xs truncate">{e.message}</td>
                      <td className="p-3">
                        <select
                          value={e.status}
                          onChange={(ev) => {
                            const st = ev.target.value as EnquiryStatus;
                            setEnquiries((prev) =>
                              prev.map((row) =>
                                row.id === e.id ? { ...row, status: st } : row
                              )
                            );
                            notify("Status updated.");
                          }}
                          className="rounded border border-slate-300 text-xs px-2 py-1"
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Quoted">Quoted</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-heading font-bold text-slate-900 mb-3">
              Contractor Bulk / BOQ Enquiries ({bulkEnquiries.length})
            </h2>
            {bulkEnquiries.length === 0 ? (
              <p className="text-sm text-slate-500">
                No bulk BOQ enquiries yet. Submit one at /bulk-enquiry.
              </p>
            ) : (
              <div className="space-y-2 text-sm">
                {bulkEnquiries.map((b) => (
                  <div key={b.id} className="border border-slate-200 rounded-lg p-3 flex justify-between">
                    <div>
                      <strong>{b.name}</strong> ({b.firm_name || "Contractor"}) — {b.phone}
                      <p className="text-xs text-slate-600">{b.project_type} • {b.location}</p>
                    </div>
                    <select
                      value={b.status}
                      onChange={(ev) => {
                        const st = ev.target.value as EnquiryStatus;
                        setBulkEnquiries((prev) =>
                          prev.map((row) => (row.id === b.id ? { ...row, status: st } : row))
                        );
                      }}
                      className="rounded border border-slate-300 text-xs px-2 py-1 h-fit"
                    >
                      <option value="New">New</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Quoted">Quoted</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SHOP SETTINGS */}
      {tab === "settings" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            notify("Shop settings saved!");
          }}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl"
        >
          <h2 className="font-heading font-bold text-lg text-slate-900">
            Shop Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shop Name
              </label>
              <input
                type="text"
                value={settings.shop_name}
                onChange={(e) =>
                  setSettings({ ...settings, shop_name: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) =>
                  setSettings({ ...settings, phone: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={settings.whatsapp_number}
                onChange={(e) =>
                  setSettings({ ...settings, whatsapp_number: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GST No.
              </label>
              <input
                type="text"
                value={settings.gst_no ?? ""}
                onChange={(e) =>
                  setSettings({ ...settings, gst_no: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Address
            </label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) =>
                setSettings({ ...settings, address: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="bg-primary-800 hover:bg-primary-900 text-white font-semibold px-6 py-2.5 rounded-xl text-sm"
          >
            Save Settings
          </button>
        </form>
      )}
    </div>
  );
}
