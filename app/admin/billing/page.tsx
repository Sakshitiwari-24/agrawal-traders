"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  History,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { POS_QUOTATION_KEY } from "@/components/admin/ConvertToBillDialog";
import {
  InvoiceReceiptDialog,
  type InvoiceReceiptData,
  type ShopSettingsInfo,
} from "@/components/admin/InvoiceReceiptDialog";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";
import {
  calculateEarnedPoints,
  calculateMaxRedeemablePoints,
  calculateRedemptionDiscount,
  DEFAULT_REWARD_CONFIG,
  type RewardProgramConfig,
} from "@/lib/rewards";

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  hsnCode: string;
  unit: string;
  sellingPrice: number;
  gstPercent: number;
  stockQty: number;
}

interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  category: "REGULAR" | "OTHER" | "DEALER";
  dealerDiscountPercent: number;
  creditLimit: number | null;
  udhaarBalance: number;
  rewardAccount?: {
    pointsBalance: number;
    lifetimePoints: number;
  } | null;
}

interface CartLine {
  productId: string;
  quotationItemId?: string;
  locked?: boolean;
  maxQuotationRemaining?: number;
  discountPercent?: number;
  name: string;
  unit: string;
  quantity: number;
  maxStock: number;
  unitPrice: number;
  discount: number;
  gstPercent: number;
}

type PriceTier = "RETAIL" | "CONTRACTOR" | "WHOLESALE";
const TIER_MULTIPLIER: Record<PriceTier, number> = {
  RETAIL: 1,
  CONTRACTOR: 0.95,
  WHOLESALE: 0.9,
};

function calcTierPrice(base: number, tier: PriceTier): number {
  return Math.round(base * TIER_MULTIPLIER[tier] * 100) / 100;
}

export default function AdminBillingPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [settings, setSettings] = useState<ShopSettingsInfo | null>(null);
  const [rewardSettings, setRewardSettings] =
    useState<RewardProgramConfig>(DEFAULT_REWARD_CONFIG);
  const [pointsToRedeem, setPointsToRedeem] = useState("0");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [linkedQuotation, setLinkedQuotation] = useState<{
    id: string;
    number: string;
    customerName: string;
  } | null>(null);
  const [priceTier, setPriceTier] = useState<PriceTier>("RETAIL");
  const [customerId, setCustomerId] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [overallDiscount, setOverallDiscount] = useState("0");
  const [paidAmount, setPaidAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<InvoiceReceiptData | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const checkoutRef = useRef<() => void>(() => {});

  const loadData = async () => {
    const [pRes, cRes, sRes, rRes] = await Promise.all([
      fetch("/api/products"),
      fetch("/api/customers"),
      fetch("/api/settings"),
      fetch("/api/rewards/settings"),
    ]);
    const pJson = await pRes.json();
    const cJson = await cRes.json();
    setProducts(pJson.products ?? []);
    setCustomers(cJson.customers ?? []);
    if (sRes.ok) {
      const sJson = await sRes.json();
      setSettings(sJson.settings ?? null);
    }
    if (rRes.ok) {
      const rJson = await rRes.json();
      if (rJson.settings) setRewardSettings(rJson.settings);
    }
  };

  useEffect(() => {
    loadData();
    try {
      const fromQ = new URLSearchParams(window.location.search).get(
        "fromQuotation"
      );
      const raw = sessionStorage.getItem(POS_QUOTATION_KEY);
      if (fromQ && raw) {
        const parsed = JSON.parse(raw);
        if (parsed.quotationId === fromQ && Array.isArray(parsed.items)) {
          setLinkedQuotation({
            id: parsed.quotationId,
            number: parsed.quotationNumber || "Quotation",
            customerName: parsed.customerName || "Customer",
          });
          if (parsed.customerId) setCustomerId(parsed.customerId);
          setCart(
            parsed.items.map(
              (it: {
                quotationItemId: string;
                productId: string;
                name: string;
                unit: string;
                quantity: number;
                maxQuotationRemaining: number;
                unitPrice: number;
                discountPercent: number;
                discount: number;
                gstPercent: number;
              }) => ({
                productId: it.productId,
                quotationItemId: it.quotationItemId,
                locked: true,
                maxQuotationRemaining: it.maxQuotationRemaining,
                discountPercent: it.discountPercent,
                name: it.name,
                unit: it.unit,
                quantity: it.quantity,
                maxStock: it.quantity,
                unitPrice: it.unitPrice,
                discount: it.discount,
                gstPercent: it.gstPercent,
              })
            )
          );
        }
      }
    } catch {
      // Ignore corrupt session payload
    }
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "F8") {
        e.preventDefault();
        checkoutRef.current();
      } else if (e.key === "Escape") {
        if (receipt) setReceipt(null);
        else setQuery("");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [receipt]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q)
    );
  }, [products, query]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId]
  );
  const dealerDiscountPct =
    selectedCustomer?.category === "DEALER"
      ? Math.max(0, Number(selectedCustomer.dealerDiscountPercent) || 0)
      : 0;

  const handleCustomerChange = (nextId: string) => {
    setCustomerId(nextId);
    setPointsToRedeem("0");
    const nextCust = customers.find((c) => c.id === nextId) ?? null;
    const nextDealerPct =
      nextCust?.category === "DEALER"
        ? Math.max(0, Number(nextCust.dealerDiscountPercent) || 0)
        : 0;

    setCart((prev) =>
      prev.map((c) => {
        if (c.locked) return c;
        const disc =
          nextDealerPct > 0
            ? Math.round(c.unitPrice * c.quantity * (nextDealerPct / 100) * 100) /
              100
            : 0;
        return { ...c, discount: disc };
      })
    );
  };

  const addToCart = (p: ProductRow) => {
    setError("");
    const existing = cart.find((c) => c.productId === p.id);
    const nextQty = existing ? existing.quantity + 1 : 1;
    if (p.stockQty <= 0 || p.stockQty < nextQty) {
      const msg = `Insufficient stock for ${p.name} (Available: ${p.stockQty} ${p.unit})`;
      setError(msg);
      toast(msg, "error");
      return;
    }
    if (existing) {
      setCart((prev) =>
        prev.map((c) => {
          if (c.productId !== p.id) return c;
          const nextDisc =
            !c.locked && dealerDiscountPct > 0
              ? Math.round(
                  c.unitPrice * nextQty * (dealerDiscountPct / 100) * 100
                ) / 100
              : c.discount;
          return { ...c, quantity: nextQty, discount: nextDisc };
        })
      );
    } else {
      const unitPrice = calcTierPrice(p.sellingPrice, priceTier);
      const initDisc =
        dealerDiscountPct > 0
          ? Math.round(unitPrice * (dealerDiscountPct / 100) * 100) / 100
          : 0;
      setCart((prev) => [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          unit: p.unit,
          quantity: 1,
          maxStock: p.stockQty,
          unitPrice,
          discount: initDisc,
          gstPercent: p.gstPercent,
        },
      ]);
    }
  };

  const setLineQty = (productId: string, nextQty: number) => {
    setError("");
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }
    const line = cart.find((c) => c.productId === productId);
    const prod = products.find((p) => p.id === productId);
    const available = prod?.stockQty ?? line?.maxStock ?? 0;
    if (
      line?.locked &&
      line.maxQuotationRemaining !== undefined &&
      nextQty > line.maxQuotationRemaining
    ) {
      const msg = `Cannot exceed remaining quoted qty (${line.maxQuotationRemaining} ${line.unit})`;
      setError(msg);
      toast(msg, "error");
      return;
    }
    if (nextQty > available) {
      const msg = `Cannot exceed available stock (${available} ${
        line?.unit ?? ""
      })`;
      setError(msg);
      toast(msg, "error");
      return;
    }
    setCart((prev) =>
      prev.map((c) => {
        if (c.productId !== productId) return c;
        if (c.locked && c.discountPercent !== undefined) {
          return {
            ...c,
            quantity: nextQty,
            discount:
              Math.round(
                c.unitPrice * nextQty * (c.discountPercent / 100) * 100
              ) / 100,
          };
        }
        const nextDisc =
          dealerDiscountPct > 0
            ? Math.round(
                c.unitPrice * nextQty * (dealerDiscountPct / 100) * 100
              ) / 100
            : c.discount;
        return { ...c, quantity: nextQty, discount: nextDisc };
      })
    );
  };

  const setLineDiscount = (productId: string, disc: number) => {
    setCart((prev) =>
      prev.map((c) =>
        c.productId === productId && !c.locked
          ? { ...c, discount: Math.max(0, disc) }
          : c
      )
    );
  };

  const handlePriceTierChange = (nextTier: PriceTier) => {
    setPriceTier(nextTier);
    setCart((prev) =>
      prev.map((c) => {
        if (c.locked) return c;
        const prod = products.find((p) => p.id === c.productId);
        if (!prod) return c;
        return { ...c, unitPrice: calcTierPrice(prod.sellingPrice, nextTier) };
      })
    );
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let itemDiscounts = 0;
    let tax = 0;
    for (const c of cart) {
      const gross = c.unitPrice * c.quantity;
      const itemDisc = Math.min(gross, Math.max(0, c.discount));
      const taxable = gross - itemDisc;
      itemDiscounts += itemDisc;
      subtotal += taxable;
      tax += taxable * (c.gstPercent / 100);
    }
    const overallDisc = Math.max(0, parseFloat(overallDiscount) || 0);
    const beforePoints = Math.max(0, subtotal + tax - overallDisc);

    const customerBalance =
      selectedCustomer?.category === "REGULAR"
        ? selectedCustomer.rewardAccount?.pointsBalance ?? 0
        : 0;
    const maxRedeemablePts =
      selectedCustomer?.category === "REGULAR"
        ? calculateMaxRedeemablePoints(beforePoints, customerBalance, rewardSettings)
        : 0;
    const requestedPts = Math.floor(Number(pointsToRedeem) || 0);
    const redemption =
      selectedCustomer?.category === "REGULAR" && requestedPts > 0
        ? calculateRedemptionDiscount(
            requestedPts,
            beforePoints,
            customerBalance,
            rewardSettings
          )
        : {
            valid: true,
            pointsRedeemed: 0,
            discountRupees: 0,
            finalPayableRupees: Math.round(beforePoints * 100) / 100,
          };

    const grand = redemption.valid
      ? redemption.finalPayableRupees
      : Math.round(beforePoints * 100) / 100;
    const estimatedEarnPts =
      selectedCustomer?.category === "REGULAR"
        ? calculateEarnedPoints(grand, rewardSettings)
        : 0;

    return {
      subtotal,
      itemDiscounts,
      tax,
      overallDisc,
      beforePoints,
      customerBalance,
      maxRedeemablePts,
      redemption,
      grand,
      estimatedEarnPts,
    };
  }, [cart, overallDiscount, selectedCustomer, pointsToRedeem, rewardSettings]);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (
      selectedCustomer?.category === "REGULAR" &&
      (Number(pointsToRedeem) || 0) > 0 &&
      !totals.redemption.valid
    ) {
      const msg = totals.redemption.error || "Invalid reward points selected";
      setError(msg);
      toast(msg, "error");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quotationId: linkedQuotation?.id || null,
          customerName: linkedQuotation?.customerName || undefined,
          items: cart,
          customerId: customerId || null,
          paymentMode,
          discountAmount: totals.overallDisc,
          pointsToRedeem:
            selectedCustomer?.category === "REGULAR"
              ? totals.redemption.pointsRedeemed
              : 0,
          paidAmount: paidAmount === "" ? undefined : Number(paidAmount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Billing failed";
        setError(msg);
        toast(msg, "error");
      } else {
        setReceipt(data.invoice);
        setCart([]);
        setOverallDiscount("0");
        setPointsToRedeem("0");
        setPaidAmount("");
        if (linkedQuotation) {
          try {
            sessionStorage.removeItem(POS_QUOTATION_KEY);
          } catch {
            // Ignore
          }
          setLinkedQuotation(null);
        }
        toast(`Bill ${data.invoice.invoiceNumber} generated!`, "success");
        await loadData();
      }
    } catch {
      setError("Network error completing sale.");
      toast("Network error completing sale.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  checkoutRef.current = () => {
    if (!submitting && cart.length > 0) void handleCheckout();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const code = query.trim().toLowerCase();
    if (!code) return;
    const exactMatch = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === code) ||
        p.sku.toLowerCase() === code
    );
    if (exactMatch) {
      e.preventDefault();
      addToCart(exactMatch);
      setQuery("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            POS Billing Counter
          </h1>
          <p className="text-xs text-slate-500">
            F2: Search • Enter: Scan Add • F8: Generate Bill • Esc: Clear
          </p>
        </div>
        <Link href="/admin/billing/history">
          <Button variant="outline">
            <History className="w-4 h-4" />
            <span>Sales History</span>
          </Button>
        </Link>
      </div>

      {linkedQuotation && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>Converting Quotation {linkedQuotation.number}</strong> for{" "}
            <strong>{linkedQuotation.customerName}</strong> — Quoted rates and discounts are locked.
          </div>
          <Link
            href={`/admin/quotations/${linkedQuotation.id}`}
            className="underline font-semibold"
          >
            Back to Quotation
          </Link>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Product Picker */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search item by name, SKU, or scan barcode (Enter)..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-600"
              />
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[65vh] overflow-y-auto">
            {filteredProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(p)}
                className="text-left border border-slate-200 hover:border-primary-700 rounded-xl p-3 bg-slate-50 hover:bg-white transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-900 line-clamp-1">
                    {p.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {p.sku} • GST {p.gstPercent}%
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-bold text-primary-900 text-sm">
                    {formatINR(calcTierPrice(p.sellingPrice, priceTier))}
                  </span>
                  <Badge
                    variant={
                      p.stockQty <= 0
                        ? "danger"
                        : p.stockQty <= 5
                        ? "warning"
                        : "success"
                    }
                  >
                    {p.stockQty} {p.unit}
                  </Badge>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Right: Active Bill */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="space-y-2">
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-accent-500" />
              <span>Current Bill ({cart.length})</span>
            </CardTitle>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "RETAIL", label: "Retail" },
                  { id: "CONTRACTOR", label: "Contractor -5%" },
                  { id: "WHOLESALE", label: "Wholesale -10%" },
                ] as const
              ).map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  size="sm"
                  variant={priceTier === t.id ? "primary" : "outline"}
                  onClick={() => handlePriceTierChange(t.id)}
                  className="text-[11px] px-2 py-1"
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  Click any item on the left to add it to the bill.
                </p>
              ) : (
                cart.map((c) => (
                  <div
                    key={c.productId}
                    className="border border-slate-200 rounded-lg p-2.5 bg-slate-50 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-slate-900 truncate">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatINR(c.unitPrice)} / {c.unit} • GST {c.gstPercent}%
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLineQty(c.productId, 0)}
                        className="p-1 text-red-600 shrink-0"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setLineQty(c.productId, c.quantity - 1)}
                          className="p-1 rounded border bg-white"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={c.quantity}
                          onChange={(e) =>
                            setLineQty(
                              c.productId,
                              Math.max(1, Number(e.target.value) || 1)
                            )
                          }
                          className="w-12 text-center text-xs font-bold border border-slate-300 rounded py-0.5 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setLineQty(c.productId, c.quantity + 1)}
                          className="p-1 rounded border bg-white"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-500">
                          {c.locked ? "Locked Disc ₹" : "Disc ₹"}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          disabled={Boolean(c.locked)}
                          value={c.discount}
                          onChange={(e) =>
                            setLineDiscount(
                              c.productId,
                              Number(e.target.value) || 0
                            )
                          }
                          className="w-16 text-right border border-slate-300 rounded px-1.5 py-0.5 bg-white disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Customer
                  </label>
                  <Select
                    value={customerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                  >
                    <option value="">Walk-in Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} [{c.category}]
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Payment Mode
                  </label>
                  <Select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CREDIT">Credit (Udhaar)</option>
                  </Select>
                </div>
              </div>

              {selectedCustomer?.category === "DEALER" && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-[11px] text-blue-900 space-y-0.5">
                  <div className="flex items-center justify-between font-semibold">
                    <span>Dealer Discount Auto-Applied</span>
                    <Badge variant="info">{dealerDiscountPct}% OFF</Badge>
                  </div>
                  <div className="text-blue-700">
                    Udhaar: {formatINR(selectedCustomer.udhaarBalance)}
                    {selectedCustomer.creditLimit !== null &&
                      ` / Limit: ${formatINR(selectedCustomer.creditLimit)}`}
                  </div>
                </div>
              )}

              {selectedCustomer?.category === "REGULAR" && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-900">
                      Reward Balance: {totals.customerBalance} pts (
                      {formatINR(
                        totals.customerBalance * rewardSettings.pointValueInRupees
                      )}
                      )
                    </span>
                    <Badge variant="success">REGULAR</Badge>
                  </div>
                  {rewardSettings.isEnabled ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min="0"
                          max={totals.maxRedeemablePts}
                          value={pointsToRedeem}
                          onChange={(e) => setPointsToRedeem(e.target.value)}
                          placeholder="Points to redeem"
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={totals.maxRedeemablePts <= 0}
                          onClick={() =>
                            setPointsToRedeem(String(totals.maxRedeemablePts))
                          }
                        >
                          Max ({totals.maxRedeemablePts})
                        </Button>
                      </div>
                      {!totals.redemption.valid ? (
                        <p className="text-rose-700 font-medium">
                          {totals.redemption.error}
                        </p>
                      ) : (
                        <p className="text-emerald-800">
                          Min {rewardSettings.minPointsToRedeem} pts • Max{" "}
                          {rewardSettings.maxRedeemPercentPerBill}% of bill •
                          Est. earn: <strong>+{totals.estimatedEarnPts} pts</strong>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-slate-500">
                      Rewards program is currently paused in Settings.
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Overall Discount (₹)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={overallDiscount}
                    onChange={(e) => setOverallDiscount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Paid Amount (₹)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Auto"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                  />
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>Taxable Subtotal:</span>
                  <strong>{formatINR(totals.subtotal)}</strong>
                </div>
                {totals.itemDiscounts > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Item Discounts:</span>
                    <strong>-{formatINR(totals.itemDiscounts)}</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>CGST + SGST:</span>
                  <strong>{formatINR(totals.tax)}</strong>
                </div>
                {totals.redemption.discountRupees > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Rewards Redeemed ({totals.redemption.pointsRedeemed} pts):
                    </span>
                    <strong>-{formatINR(totals.redemption.discountRupees)}</strong>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-primary-900 border-t border-slate-200 pt-1.5">
                  <span>Grand Total:</span>
                  <span>{formatINR(totals.grand)}</span>
                </div>
              </div>

              <Button
                variant="accent"
                className="w-full py-3"
                disabled={submitting || cart.length === 0}
                onClick={handleCheckout}
              >
                {submitting ? "Generating Bill..." : "Generate Bill & Print GST Invoice"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <InvoiceReceiptDialog
        invoice={receipt}
        settings={settings}
        onClose={() => setReceipt(null)}
      />
    </div>
  );
}
