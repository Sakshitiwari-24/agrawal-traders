"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Plus,
  Save,
  Search,
  Send,
  Split,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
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
import { calculateQuotationTotals } from "@/lib/quotation";
import { amountInWordsINR, formatINR } from "@/lib/utils";

const DRAFT_STORAGE_KEY = "at_quotation_draft_new";

interface ProductOpt {
  id: string;
  name: string;
  sku: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  gstPercent: number;
  stockQty: number;
  categoryId: string;
  brandId: string | null;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
}

interface CustomerOpt {
  id: string;
  name: string;
  phone: string;
  address: string | null;
  gstin: string | null;
  category?: "REGULAR" | "OTHER" | "DEALER";
  dealerDiscountPercent?: number;
  creditLimit?: number | null;
}

interface FormLineItem {
  key: string;
  productId: string;
  brand: string;
  description: string;
  variant: string;
  quantity: number;
  unit: string;
  rate: number;
  purchasePriceSnapshot: number;
  discountPercent: number;
  gstPercent: number;
  currentStock: number;
}

export interface InitialQuotationData {
  id: string;
  quotationNumber: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
  customerGstin: string | null;
  date: string;
  validUntil: string;
  followUpDate: string | null;
  transportCharges: number;
  otherCharges: number;
  notes: string | null;
  terms: string | null;
  items: {
    id: string;
    productId: string;
    brand: string;
    description: string;
    variant: string | null;
    quantity: number;
    unit: string;
    rate: number;
    purchasePriceSnapshot: number;
    discountPercent: number;
    gstPercent: number;
    currentStock?: number;
  }[];
}

function isoPlusDays(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export function QuotationForm({
  initialData,
}: {
  initialData?: InitialQuotationData | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(initialData);

  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>(
    []
  );
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);

  // Header fields
  const [customerId, setCustomerId] = useState(initialData?.customerId ?? "");
  const [customerName, setCustomerName] = useState(
    initialData?.customerName ?? "Walk-in Customer"
  );
  const [customerPhone, setCustomerPhone] = useState(
    initialData?.customerPhone ?? ""
  );
  const [customerAddress, setCustomerAddress] = useState(
    initialData?.customerAddress ?? ""
  );
  const [customerGstin, setCustomerGstin] = useState(
    initialData?.customerGstin ?? ""
  );
  const [date, setDate] = useState(
    initialData?.date
      ? initialData.date.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [validUntil, setValidUntil] = useState(
    initialData?.validUntil ? initialData.validUntil.slice(0, 10) : isoPlusDays(15)
  );
  const [followUpDate, setFollowUpDate] = useState(
    initialData?.followUpDate ? initialData.followUpDate.slice(0, 10) : ""
  );
  const [transportCharges, setTransportCharges] = useState(
    String(initialData?.transportCharges ?? 0)
  );
  const [otherCharges, setOtherCharges] = useState(
    String(initialData?.otherCharges ?? 0)
  );
  const [notes, setNotes] = useState(initialData?.notes ?? "");
  const [terms, setTerms] = useState(initialData?.terms ?? "");
  const [outputMode, setOutputMode] = useState<"single" | "split">("single");

  const [items, setItems] = useState<FormLineItem[]>(
    (initialData?.items ?? []).map((it, idx) => ({
      key: it.id || `init-${idx}`,
      productId: it.productId,
      brand: it.brand || "General",
      description: it.description,
      variant: it.variant ?? "",
      quantity: it.quantity,
      unit: it.unit,
      rate: it.rate,
      purchasePriceSnapshot: it.purchasePriceSnapshot,
      discountPercent: it.discountPercent,
      gstPercent: it.gstPercent,
      currentStock: it.currentStock ?? 0,
    }))
  );

  // Picker state
  const [pickerBrand, setPickerBrand] = useState("");
  const [pickerCat, setPickerCat] = useState("");
  const [pickerSearch, setPickerSearch] = useState("");
  const [selectedPickerProd, setSelectedPickerProd] =
    useState<ProductOpt | null>(null);
  const [pickerQty, setPickerQty] = useState("1");
  const [multiBrandTarget, setMultiBrandTarget] = useState<ProductOpt | null>(null);
  const [multiBrandSelected, setMultiBrandSelected] = useState<string[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const qtyInputRef = useRef<HTMLInputElement>(null);

  // Quick Add Customer Dialog
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [qcName, setQcName] = useState("");
  const [qcPhone, setQcPhone] = useState("");
  const [qcCategory, setQcCategory] = useState<"REGULAR" | "OTHER" | "DEALER">(
    "OTHER"
  );
  const [qcAddress, setQcAddress] = useState("");
  const [qcGstin, setQcGstin] = useState("");
  const [savingCust, setSavingCust] = useState(false);

  // Split Preview Dialog
  const [splitPreviewStatus, setSplitPreviewStatus] = useState<
    "DRAFT" | "SENT" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/products").then((r) => r.json()),
      fetch("/api/customers").then((r) => r.json()),
      fetch("/api/meta").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([pJson, cJson, mJson, sJson]) => {
      setProducts(pJson.products ?? []);
      setCustomers(cJson.customers ?? []);
      setCategories(mJson.categories ?? []);
      setBrands(mJson.brands ?? []);

      if (!isEdit && sJson.settings) {
        if (!initialData) {
          setValidUntil(isoPlusDays(sJson.settings.defaultValidityDays || 15));
          setTerms(sJson.settings.defaultTerms || "");
        }
      }

      if (!isEdit) {
        try {
          const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed.items) && parsed.items.length > 0) {
              setItems(parsed.items);
              if (parsed.customerId !== undefined)
                setCustomerId(parsed.customerId);
              if (parsed.customerName) setCustomerName(parsed.customerName);
              if (parsed.customerPhone !== undefined)
                setCustomerPhone(parsed.customerPhone);
              if (parsed.customerAddress !== undefined)
                setCustomerAddress(parsed.customerAddress);
              if (parsed.customerGstin !== undefined)
                setCustomerGstin(parsed.customerGstin);
              if (parsed.notes !== undefined) setNotes(parsed.notes);
              setDraftRestored(true);
            }
          }
        } catch {
          // Ignore corrupt local draft
        }
      }
      hydratedRef.current = true;
    });
  }, [isEdit, initialData]);

  // Auto-save draft for new quotation
  useEffect(() => {
    if (isEdit || !hydratedRef.current) return;
    try {
      if (items.length > 0) {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            customerId,
            customerName,
            customerPhone,
            customerAddress,
            customerGstin,
            notes,
            items,
          })
        );
      } else {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [
    isEdit,
    items,
    customerId,
    customerName,
    customerPhone,
    customerAddress,
    customerGstin,
    notes,
  ]);

  const pickerFiltered = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (pickerBrand && p.brandId !== pickerBrand) return false;
      if (pickerCat && p.categoryId !== pickerCat) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.brand?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, pickerBrand, pickerCat, pickerSearch]);

  const selectedCustomerObj = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId]
  );
  const activeDealerDiscountPct =
    selectedCustomerObj?.category === "DEALER"
      ? Math.max(0, Number(selectedCustomerObj.dealerDiscountPercent) || 0)
      : 0;

  const addProductLine = (
    prod: ProductOpt,
    qtyToAdd = 1,
    overrideBrandName?: string
  ) => {
    const brandName = overrideBrandName || prod.brand?.name || "General";
    setItems((prev) => [
      ...prev,
      {
        key: `${prod.id}-${brandName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: prod.id,
        brand: brandName,
        description: prod.name,
        variant: prod.sku,
        quantity: Math.max(0.01, qtyToAdd),
        unit: prod.unit,
        rate: prod.sellingPrice,
        purchasePriceSnapshot: prod.purchasePrice,
        discountPercent: activeDealerDiscountPct,
        gstPercent: prod.gstPercent,
        currentStock: prod.stockQty,
      },
    ]);
    setSelectedPickerProd(null);
    setPickerSearch("");
    setPickerQty("1");
    searchInputRef.current?.focus();
  };

  const openMultiBrandModal = (prod: ProductOpt) => {
    setMultiBrandTarget(prod);
    const defaultBrand = prod.brand?.name;
    setMultiBrandSelected(defaultBrand ? [defaultBrand] : []);
  };

  const handleAddMultiBrands = () => {
    if (!multiBrandTarget || multiBrandSelected.length === 0) return;
    const qty = Math.max(0.01, Number(pickerQty) || 1);
    const prod = multiBrandTarget;
    setItems((prev) => [
      ...prev,
      ...multiBrandSelected.map((bName) => ({
        key: `${prod.id}-${bName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: prod.id,
        brand: bName,
        description: prod.name,
        variant: prod.sku,
        quantity: qty,
        unit: prod.unit,
        rate: prod.sellingPrice,
        purchasePriceSnapshot: prod.purchasePrice,
        discountPercent: activeDealerDiscountPct,
        gstPercent: prod.gstPercent,
        currentStock: prod.stockQty,
      })),
    ]);
    toast(
      `Added ${prod.name} for ${multiBrandSelected.length} brand(s)`,
      "success"
    );
    setMultiBrandTarget(null);
    setMultiBrandSelected([]);
    setSelectedPickerProd(null);
    setPickerSearch("");
    setPickerQty("1");
  };

  const handleCustomerSelect = (nextId: string) => {
    setCustomerId(nextId);
    if (!nextId) return;
    const cust = customers.find((c) => c.id === nextId);
    if (cust) {
      setCustomerName(cust.name);
      setCustomerPhone(cust.phone);
      setCustomerAddress(cust.address ?? "");
      setCustomerGstin(cust.gstin ?? "");
      const dealerPct =
        cust.category === "DEALER"
          ? Math.max(0, Number(cust.dealerDiscountPercent) || 0)
          : 0;
      if (dealerPct > 0) {
        setItems((prev) =>
          prev.map((it) =>
            it.discountPercent === 0 ? { ...it, discountPercent: dealerPct } : it
          )
        );
        toast(`Applied ${dealerPct}% dealer discount to 0%-discount lines`, "info");
      }
    }
  };

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCust(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: qcName,
          phone: qcPhone,
          category: qcCategory,
          address: qcAddress || null,
          gstin: qcGstin || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.customer) {
        setCustomers((prev) => [...prev, data.customer]);
        setCustomerId(data.customer.id);
        setCustomerName(data.customer.name);
        setCustomerPhone(data.customer.phone);
        setCustomerAddress(data.customer.address ?? "");
        setCustomerGstin(data.customer.gstin ?? "");
        setQuickCustOpen(false);
        setQcName("");
        setQcPhone("");
        setQcAddress("");
        setQcGstin("");
        toast(`Customer "${data.customer.name}" added`, "success");
      } else {
        toast(data.error || "Failed to add customer", "error");
      }
    } finally {
      setSavingCust(false);
    }
  };

  const updateLine = (key: string, patch: Partial<FormLineItem>) => {
    setItems((prev) =>
      prev.map((it) => (it.key === key ? { ...it, ...patch } : it))
    );
  };

  const removeLine = (key: string) => {
    setItems((prev) => prev.filter((it) => it.key !== key));
  };

  const totals = useMemo(
    () =>
      calculateQuotationTotals(
        items,
        Number(transportCharges) || 0,
        Number(otherCharges) || 0
      ),
    [items, transportCharges, otherCharges]
  );

  const splitPreviews = useMemo(() => {
    const tCharge = Math.max(0, Number(transportCharges) || 0);
    const oCharge = Math.max(0, Number(otherCharges) || 0);
    return totals.brandGroups.map((grp, idx) => {
      const grpItems = grp.items.map((x) => x.item);
      const grpTot = calculateQuotationTotals(
        grpItems,
        idx === 0 ? tCharge : 0,
        idx === 0 ? oCharge : 0
      );
      return {
        brand: grp.brand,
        itemCount: grpItems.length,
        grandTotal: grpTot.grandTotal,
      };
    });
  }, [totals.brandGroups, transportCharges, otherCharges]);

  const submitQuotation = async (
    targetStatus: "DRAFT" | "SENT",
    confirmedSplit = false
  ) => {
    if (items.length === 0) {
      toast("Add at least one item before saving.", "error");
      return;
    }

    if (!isEdit && outputMode === "split" && !confirmedSplit && splitPreviews.length > 1) {
      setSplitPreviewStatus(targetStatus);
      return;
    }

    setSubmitting(true);
    try {
      const bodyPayload = {
        ...(isEdit ? { action: "edit" } : { mode: outputMode }),
        status: targetStatus,
        customerId: customerId || null,
        customerName: customerName.trim() || "Walk-in Customer",
        customerPhone: customerPhone.trim() || null,
        customerAddress: customerAddress.trim() || null,
        customerGstin: customerGstin.trim() || null,
        date,
        validUntil,
        followUpDate: followUpDate || null,
        transportCharges: Number(transportCharges) || 0,
        otherCharges: Number(otherCharges) || 0,
        notes: notes.trim() || null,
        terms,
        items: items.map((it) => ({
          productId: it.productId,
          brand: it.brand,
          description: it.description,
          variant: it.variant || null,
          quantity: it.quantity,
          unit: it.unit,
          rate: it.rate,
          discountPercent: it.discountPercent,
          gstPercent: it.gstPercent,
        })),
      };

      const url = isEdit
        ? `/api/quotations/${initialData!.id}`
        : "/api/quotations";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to save quotation", "error");
        return;
      }

      if (!isEdit) {
        try {
          localStorage.removeItem(DRAFT_STORAGE_KEY);
        } catch {
          // Ignore
        }
      }

      setSplitPreviewStatus(null);
      if (data.quotations && data.quotations.length > 1) {
        toast(
          `Created ${data.quotations.length} brand-split quotations!`,
          "success"
        );
        router.push("/admin/quotations");
      } else {
        toast(
          isEdit
            ? "Quotation updated!"
            : `Quotation ${data.quotation.quotationNumber} created!`,
          "success"
        );
        router.push(`/admin/quotations/${data.quotation.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/quotations">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Quotations</span>
            </Button>
          </Link>
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900">
              {isEdit
                ? `Edit Draft ${initialData?.quotationNumber}`
                : "New Quotation"}
            </h1>
            {!isEdit && items.length > 0 && (
              <p className="text-[11px] text-emerald-700 font-medium">
                {draftRestored
                  ? "Restored unsaved draft automatically."
                  : "Draft auto-saved locally."}
              </p>
            )}
          </div>
        </div>
        {draftRestored && !isEdit && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              localStorage.removeItem(DRAFT_STORAGE_KEY);
              setItems([]);
              setDraftRestored(false);
            }}
          >
            Discard Draft
          </Button>
        )}
      </div>

      {/* Customer & Quotation Header */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Customer &amp; Dates</CardTitle>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setQuickCustOpen(true)}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Quick Add Customer</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Select Customer
              </label>
              <Select
                value={customerId}
                onChange={(e) => handleCustomerSelect(e.target.value)}
              >
                <option value="">Walk-in / Custom Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) [{c.category || "OTHER"}]
                  </option>
                ))}
              </Select>
              {activeDealerDiscountPct > 0 && (
                <p className="text-[11px] font-semibold text-blue-700 mt-1">
                  Dealer Discount: {activeDealerDiscountPct}% auto-applied
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Quotation Date
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Valid Until
              </label>
              <Input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Follow-up Date
              </label>
              <Input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Customer Name *
              </label>
              <Input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <Input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="WhatsApp / Mobile"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Address / Site
              </label>
              <Input
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Delivery address"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">GSTIN</label>
              <Input
                value={customerGstin}
                onChange={(e) => setCustomerGstin(e.target.value)}
                placeholder="Optional customer GSTIN"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Keyboard-friendly Item Picker */}
      <Card>
        <CardHeader>
          <CardTitle>Add Items (Keyboard Friendly: Search → Enter → Qty → Enter)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold mb-1">
                Brand Filter
              </label>
              <Select
                value={pickerBrand}
                onChange={(e) => setPickerBrand(e.target.value)}
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold mb-1">
                Category Filter
              </label>
              <Select
                value={pickerCat}
                onChange={(e) => setPickerCat(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold mb-1">
                Search Name / SKU / Brand
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  value={pickerSearch}
                  onChange={(e) => {
                    setPickerSearch(e.target.value);
                    setSelectedPickerProd(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && pickerFiltered[0]) {
                      e.preventDefault();
                      setSelectedPickerProd(pickerFiltered[0]);
                      setPickerSearch(pickerFiltered[0].name);
                      qtyInputRef.current?.focus();
                      qtyInputRef.current?.select();
                    }
                  }}
                  placeholder="Type product name or SKU, press Enter..."
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-600"
                />
              </div>
            </div>
            <div className="md:col-span-1">
              <label className="block text-[11px] font-semibold mb-1">
                Qty
              </label>
              <input
                ref={qtyInputRef}
                type="number"
                min="0.01"
                step="0.01"
                value={pickerQty}
                onChange={(e) => setPickerQty(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const target = selectedPickerProd || pickerFiltered[0];
                    if (target) addProductLine(target, Number(pickerQty) || 1);
                  }
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-right"
              />
            </div>
            <div className="md:col-span-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  const target = selectedPickerProd || pickerFiltered[0];
                  if (target) addProductLine(target, Number(pickerQty) || 1);
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Add Item</span>
              </Button>
            </div>
          </div>

          {pickerSearch.trim() && !selectedPickerProd && pickerFiltered.length > 0 && (
            <div className="border border-slate-200 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100 bg-slate-50">
              {pickerFiltered.slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="px-3 py-2 hover:bg-white flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => addProductLine(p, Number(pickerQty) || 1)}
                    className="flex-1 text-left"
                  >
                    <span className="font-semibold text-slate-900">
                      {p.name}
                    </span>{" "}
                    <span className="text-slate-400 font-mono">({p.sku})</span>
                    <span className="ml-2 text-primary-700 font-semibold">
                      {p.brand?.name ?? "General"}
                    </span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={p.stockQty > 0 ? "info" : "danger"}>
                      Stock: {p.stockQty} {p.unit}
                    </Badge>
                    <span className="font-bold text-primary-900">
                      {formatINR(p.sellingPrice)}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openMultiBrandModal(p)}
                      title="Select multiple brands for this item"
                    >
                      + Multi-Brand
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Brand-grouped Line Items */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Quotation Line Items ({items.length})</CardTitle>
          {!isEdit && (
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={outputMode === "single" ? "primary" : "outline"}
                onClick={() => setOutputMode("single")}
              >
                Single quotation with brand-wise sections
              </Button>
              <Button
                type="button"
                size="sm"
                variant={outputMode === "split" ? "primary" : "outline"}
                onClick={() => setOutputMode("split")}
              >
                <Split className="w-3.5 h-3.5" />
                <span>Split into separate quotations per brand</span>
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {totals.brandGroups.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No items added yet. Use the picker above to add products.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {totals.brandGroups.map((grp) => (
                <div key={grp.brand}>
                  <div className="bg-primary-900/5 px-4 py-2 flex items-center justify-between border-b border-slate-200">
                    <span className="font-heading font-bold text-sm text-primary-900">
                      Brand: {grp.brand} ({grp.items.length} items)
                    </span>
                    <span className="text-xs font-bold text-primary-900">
                      Brand Subtotal: {formatINR(grp.total)}
                    </span>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product / Variant</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className="text-right">Rate (₹)</TableHead>
                        <TableHead className="text-right">Disc %</TableHead>
                        <TableHead className="text-right">GST %</TableHead>
                        <TableHead className="print:hidden">Margin / Stock</TableHead>
                        <TableHead className="text-right">Line Total</TableHead>
                        <TableHead className="text-right">Del</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {grp.items.map(({ item, calc }) => (
                        <TableRow key={item.key}>
                          <TableCell className="min-w-[200px]">
                            <Input
                              value={item.description}
                              onChange={(e) =>
                                updateLine(item.key, {
                                  description: e.target.value,
                                })
                              }
                              className="text-xs font-semibold mb-1"
                            />
                            <Input
                              value={item.variant}
                              onChange={(e) =>
                                updateLine(item.key, { variant: e.target.value })
                              }
                              placeholder="Size / Variant"
                              className="text-[11px] mb-1"
                            />
                            <Select
                              value={item.brand}
                              onChange={(e) =>
                                updateLine(item.key, { brand: e.target.value })
                              }
                              className="text-[11px] h-7 py-0"
                            >
                              <option value="General">Brand: General</option>
                              {!brands.some((b) => b.name === item.brand) &&
                                item.brand !== "General" && (
                                  <option value={item.brand}>{item.brand}</option>
                                )}
                              {brands.map((b) => (
                                <option key={b.id} value={b.name}>
                                  Brand: {b.name}
                                </option>
                              ))}
                            </Select>
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) =>
                                updateLine(item.key, {
                                  quantity: Math.max(
                                    0.01,
                                    Number(e.target.value) || 0.01
                                  ),
                                })
                              }
                              className="w-20 ml-auto text-right"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              value={item.unit}
                              onChange={(e) =>
                                updateLine(item.key, { unit: e.target.value })
                              }
                              className="w-20 text-xs"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.rate}
                              onChange={(e) =>
                                updateLine(item.key, {
                                  rate: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-24 ml-auto text-right"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={item.discountPercent}
                              onChange={(e) =>
                                updateLine(item.key, {
                                  discountPercent: Math.min(
                                    100,
                                    Math.max(0, Number(e.target.value) || 0)
                                  ),
                                })
                              }
                              className="w-16 ml-auto text-right"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              min="0"
                              max="28"
                              step="1"
                              value={item.gstPercent}
                              onChange={(e) =>
                                updateLine(item.key, {
                                  gstPercent: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                })
                              }
                              className="w-16 ml-auto text-right"
                            />
                          </TableCell>
                          <TableCell className="print:hidden whitespace-nowrap">
                            <div className="space-y-1">
                              <Badge
                                variant={
                                  item.currentStock > 0 ? "info" : "danger"
                                }
                              >
                                Stock: {item.currentStock} {item.unit}
                              </Badge>
                              {calc.isBelowCost ? (
                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>
                                    Below cost ({formatINR(item.purchasePriceSnapshot)})
                                  </span>
                                </div>
                              ) : (
                                <div className="text-[11px] font-semibold text-emerald-700">
                                  Margin:{" "}
                                  {calc.marginPercent !== null
                                    ? `${calc.marginPercent}%`
                                    : "—"}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-bold whitespace-nowrap">
                            {formatINR(calc.lineTotal)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                title="Add this item for other brands"
                                onClick={() => {
                                  const matched = products.find(
                                    (p) => p.id === item.productId
                                  );
                                  if (matched) {
                                    openMultiBrandModal(matched);
                                  } else {
                                    openMultiBrandModal({
                                      id: item.productId,
                                      name: item.description,
                                      sku: item.variant,
                                      unit: item.unit,
                                      purchasePrice: item.purchasePriceSnapshot,
                                      sellingPrice: item.rate,
                                      gstPercent: item.gstPercent,
                                      stockQty: item.currentStock,
                                      categoryId: "",
                                      brandId: null,
                                      category: { id: "", name: "" },
                                      brand: { id: "", name: item.brand },
                                    });
                                  }
                                }}
                              >
                                + Brand
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => removeLine(item.key)}
                              >
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary, Charges, Notes & Terms */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Notes &amp; Terms</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Internal / Customer Notes
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional site notes or delivery schedule..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Terms &amp; Conditions
              </label>
              <textarea
                rows={5}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-600"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Summary &amp; Charges</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">
                  Transport Charges (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={transportCharges}
                  onChange={(e) => setTransportCharges(e.target.value)}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Other Charges (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(e.target.value)}
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Gross Subtotal:</span>
                <strong>{formatINR(totals.subtotal)}</strong>
              </div>
              {totals.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Line Discounts:</span>
                  <strong>-{formatINR(totals.discountTotal)}</strong>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-600">Taxable Value:</span>
                <strong>{formatINR(totals.taxableTotal)}</strong>
              </div>
              {totals.gstBreakup.map((slab) => (
                <div
                  key={slab.gstPercent}
                  className="flex justify-between text-[11px] text-slate-500"
                >
                  <span>
                    GST {slab.gstPercent}% (CGST {formatINR(slab.cgst)} + SGST{" "}
                    {formatINR(slab.sgst)}):
                  </span>
                  <span>{formatINR(slab.totalGst)}</span>
                </div>
              ))}
              {totals.transportCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Transport:</span>
                  <span>{formatINR(totals.transportCharges)}</span>
                </div>
              )}
              {totals.otherCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Other Charges:</span>
                  <span>{formatINR(totals.otherCharges)}</span>
                </div>
              )}
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Round Off:</span>
                <span>
                  {totals.roundOff >= 0 ? "+" : ""}
                  {totals.roundOff.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-primary-900 border-t border-slate-200 pt-2">
                <span>Grand Total:</span>
                <span>{formatINR(totals.grandTotal)}</span>
              </div>
              <div className="text-[11px] text-slate-600 italic text-right">
                {amountInWordsINR(totals.grandTotal)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={submitting || items.length === 0}
                onClick={() => submitQuotation("DRAFT")}
              >
                <Save className="w-4 h-4" />
                <span>{submitting ? "Saving..." : "Save as Draft"}</span>
              </Button>
              <Button
                type="button"
                variant="accent"
                disabled={submitting || items.length === 0}
                onClick={() => submitQuotation("SENT")}
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? "Saving..." : "Save & Mark Sent"}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Add Customer Dialog */}
      <Dialog
        open={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        title="Quick Add Customer"
      >
        <form onSubmit={handleQuickAddCustomer} className="space-y-3">
          <Input
            required
            placeholder="Customer Name *"
            value={qcName}
            onChange={(e) => setQcName(e.target.value)}
          />
          <Input
            required
            placeholder="Phone *"
            value={qcPhone}
            onChange={(e) => setQcPhone(e.target.value)}
          />
          <div>
            <label className="block text-xs font-semibold mb-1">
              Customer Category *
            </label>
            <Select
              value={qcCategory}
              onChange={(e) =>
                setQcCategory(
                  e.target.value as "REGULAR" | "OTHER" | "DEALER"
                )
              }
            >
              <option value="OTHER">OTHER (Standard)</option>
              <option value="REGULAR">REGULAR (Rewards Eligible)</option>
              <option value="DEALER">DEALER (Trade Discount)</option>
            </Select>
          </div>
          <Input
            placeholder="Address / Site"
            value={qcAddress}
            onChange={(e) => setQcAddress(e.target.value)}
          />
          <Input
            placeholder="GSTIN (Optional)"
            value={qcGstin}
            onChange={(e) => setQcGstin(e.target.value)}
          />
          <Button type="submit" disabled={savingCust} className="w-full">
            {savingCust ? "Saving..." : "Add & Select Customer"}
          </Button>
        </form>
      </Dialog>

      {/* Split Per Brand Preview Dialog */}
      <Dialog
        open={Boolean(splitPreviewStatus)}
        onClose={() => setSplitPreviewStatus(null)}
        title="Preview Brand-Split Quotations"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">
            This will generate{" "}
            <strong>{splitPreviews.length} separate linked quotations</strong>{" "}
            for {customerName}, grouped under one request:
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brand</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {splitPreviews.map((sp) => (
                <TableRow key={sp.brand}>
                  <TableCell className="font-semibold text-primary-900">
                    {sp.brand}
                  </TableCell>
                  <TableCell className="text-right">{sp.itemCount}</TableCell>
                  <TableCell className="text-right font-bold">
                    {formatINR(sp.grandTotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setSplitPreviewStatus(null)}
            >
              Back
            </Button>
            <Button
              variant="accent"
              disabled={submitting}
              onClick={() =>
                submitQuotation(splitPreviewStatus || "DRAFT", true)
              }
            >
              {submitting
                ? "Generating..."
                : `Confirm & Generate ${splitPreviews.length} Quotations`}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Multi-Brand Selection Dialog for Same Item */}
      <Dialog
        open={Boolean(multiBrandTarget)}
        onClose={() => setMultiBrandTarget(null)}
        title={`Select Brands for ${multiBrandTarget?.name ?? "Item"}`}
      >
        {multiBrandTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-slate-600">
              Choose one or more brands to add <strong>{multiBrandTarget.name}</strong>{" "}
              under separate brand sections (you can adjust each brand&apos;s rate and
              quantity afterward).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-1">
              {brands.map((b) => {
                const checked = multiBrandSelected.includes(b.name);
                return (
                  <label
                    key={b.id}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                      checked
                        ? "border-primary-700 bg-primary-50 text-primary-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setMultiBrandSelected((prev) => [...prev, b.name]);
                        } else {
                          setMultiBrandSelected((prev) =>
                            prev.filter((n) => n !== b.name)
                          );
                        }
                      }}
                    />
                    <span className="truncate">{b.name}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMultiBrandTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={multiBrandSelected.length === 0}
                onClick={handleAddMultiBrands}
              >
                Add {multiBrandSelected.length} Brand(s)
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
