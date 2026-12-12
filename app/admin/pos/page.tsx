"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RefreshCw, Search, ShoppingCart, Trash2, WifiOff } from "lucide-react";
import {
  InvoiceReceiptDialog,
  type InvoiceReceiptData,
  type ShopSettingsInfo,
} from "@/components/admin/InvoiceReceiptDialog";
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
import {
  calculateEarnedPoints,
  calculateMaxRedeemablePoints,
  calculateRedemptionDiscount,
  DEFAULT_REWARD_CONFIG,
  type RewardProgramConfig,
} from "@/lib/rewards";
import { formatINR } from "@/lib/utils";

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
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  gstPercent: number;
}

const CART_DRAFT_KEY = "at_pos_cart_draft";
const OFFLINE_QUEUE_KEY = "at_pos_offline_queue";

type PriceTier = "RETAIL" | "CONTRACTOR" | "WHOLESALE";
const TIER_MULTIPLIER: Record<PriceTier, number> = {
  RETAIL: 1,
  CONTRACTOR: 0.95,
  WHOLESALE: 0.9,
};

function calcTierPrice(baseSellingPrice: number, tier: PriceTier): number {
  return Math.round(baseSellingPrice * TIER_MULTIPLIER[tier] * 100) / 100;
}

interface QueuedBill {
  id: string;
  createdAt: string;
  grandTotal: number;
  payload: {
    items: CartLine[];
    customerId: string | null;
    paymentMode: string;
    discountAmount: number;
    paidAmount?: number;
  };
}

export default function PosBillingPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [settings, setSettings] = useState<ShopSettingsInfo | null>(null);
  const [rewardSettings, setRewardSettings] =
    useState<RewardProgramConfig>(DEFAULT_REWARD_CONFIG);
  const [pointsToRedeem, setPointsToRedeem] = useState("0");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [priceTier, setPriceTier] = useState<PriceTier>("RETAIL");
  const [customerId, setCustomerId] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [discount, setDiscount] = useState("0");
  const [paidAmount, setPaidAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<QueuedBill[]>([]);
  const [receipt, setReceipt] = useState<InvoiceReceiptData | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const checkoutRef = useRef<() => void>(() => {});
  const draftHydratedRef = useRef(false);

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
    if (typeof navigator !== "undefined") {
      setIsOnline(navigator.onLine);
    }
    try {
      const savedDraft = localStorage.getItem(CART_DRAFT_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedQueue = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (savedQueue) {
        const parsedQueue = JSON.parse(savedQueue);
        if (Array.isArray(parsedQueue)) setOfflineQueue(parsedQueue);
      }
    } catch {
      // Ignore corrupt localStorage data
    } finally {
      draftHydratedRef.current = true;
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!draftHydratedRef.current) return;
    try {
      if (cart.length > 0) {
        localStorage.setItem(CART_DRAFT_KEY, JSON.stringify(cart));
      } else {
        localStorage.removeItem(CART_DRAFT_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "F8") {
        e.preventDefault();
        checkoutRef.current();
      } else if (e.key === "Escape") {
        if (receipt) {
          setReceipt(null);
        } else {
          setQuery("");
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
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

  const addToCart = (p: ProductRow) => {
    setError("");
    const existing = cart.find((c) => c.productId === p.id);
    const nextQty = existing ? existing.quantity + 1 : 1;
    if (p.stockQty < nextQty) {
      setError(`Insufficient stock for ${p.name} (Available: ${p.stockQty})`);
      return;
    }
    if (existing) {
      setCart((prev) =>
        prev.map((c) =>
          c.productId === p.id ? { ...c, quantity: nextQty } : c
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          unit: p.unit,
          quantity: 1,
          unitPrice: calcTierPrice(p.sellingPrice, priceTier),
          gstPercent: p.gstPercent,
        },
      ]);
    }
  };

  const handlePriceTierChange = (nextTier: PriceTier) => {
    setPriceTier(nextTier);
    setCart((prev) =>
      prev.map((c) => {
        const prod = products.find((p) => p.id === c.productId);
        if (!prod) return c;
        return {
          ...c,
          unitPrice: calcTierPrice(prod.sellingPrice, nextTier),
        };
      })
    );
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.productId === productId
            ? { ...c, quantity: Math.max(0, c.quantity + delta) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId]
  );
  const dealerDiscountPct =
    selectedCustomer?.category === "DEALER"
      ? Math.max(0, Number(selectedCustomer.dealerDiscountPercent) || 0)
      : 0;

  const totals = useMemo(() => {
    let subtotal = 0;
    let dealerDisc = 0;
    let tax = 0;
    for (const c of cart) {
      const gross = c.unitPrice * c.quantity;
      const lineDisc =
        dealerDiscountPct > 0
          ? Math.round(gross * (dealerDiscountPct / 100) * 100) / 100
          : 0;
      const base = Math.max(0, gross - lineDisc);
      dealerDisc += lineDisc;
      subtotal += base;
      tax += base * (c.gstPercent / 100);
    }
    const disc = Math.max(0, parseFloat(discount) || 0);
    const beforePoints = Math.max(0, subtotal + tax - disc);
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
      dealerDisc,
      tax,
      disc,
      beforePoints,
      customerBalance,
      maxRedeemablePts,
      redemption,
      grand,
      estimatedEarnPts,
    };
  }, [cart, discount, dealerDiscountPct, selectedCustomer, pointsToRedeem, rewardSettings]);

  const saveOfflineQueue = (nextQueue: QueuedBill[]) => {
    setOfflineQueue(nextQueue);
    try {
      if (nextQueue.length > 0) {
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(nextQueue));
      } else {
        localStorage.removeItem(OFFLINE_QUEUE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const queueBillLocally = (payload: QueuedBill["payload"], grandTotal: number) => {
    const entry: QueuedBill = {
      id: `OFF-${Date.now()}`,
      createdAt: new Date().toISOString(),
      grandTotal,
      payload,
    };
    const nextQueue = [...offlineQueue, entry];
    saveOfflineQueue(nextQueue);
    setCart([]);
    setDiscount("0");
    setPaidAmount("");
    setInfoMsg(
      `Offline Mode: Bill queued locally (${nextQueue.length} pending). Will sync when online.`
    );
  };

  const syncOfflineQueue = async () => {
    if (offlineQueue.length === 0) return;
    setSyncing(true);
    setError("");
    setInfoMsg("");
    const remaining: QueuedBill[] = [];
    let syncedCount = 0;

    for (const bill of offlineQueue) {
      try {
        const res = await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bill.payload),
        });
        if (res.ok) {
          syncedCount++;
        } else {
          const data = await res.json().catch(() => ({}));
          setError(
            data.error || `Failed to sync queued bill (${bill.id}).`
          );
          remaining.push(bill);
        }
      } catch {
        remaining.push(bill);
      }
    }

    saveOfflineQueue(remaining);
    if (syncedCount > 0) {
      setInfoMsg(
        `Synced ${syncedCount} offline bill(s).${
          remaining.length > 0 ? ` ${remaining.length} still pending.` : ""
        }`
      );
      loadData();
    }
    setSyncing(false);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError("");
    setInfoMsg("");

    const payload: QueuedBill["payload"] & {
      pointsToRedeem?: number;
      source?: string;
    } = {
      source: "POS",
      items: cart.map((c) => ({
        ...c,
        discount:
          dealerDiscountPct > 0
            ? Math.round(
                c.unitPrice * c.quantity * (dealerDiscountPct / 100) * 100
              ) / 100
            : 0,
      })),
      customerId: customerId || null,
      paymentMode,
      discountAmount: totals.disc,
      pointsToRedeem:
        selectedCustomer?.category === "REGULAR"
          ? totals.redemption.pointsRedeemed
          : 0,
      paidAmount: paidAmount === "" ? undefined : Number(paidAmount),
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueBillLocally(payload, totals.grand);
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Billing failed");
      } else {
        setReceipt(data.invoice);
        setCart([]);
        setDiscount("0");
        setPointsToRedeem("0");
        setPaidAmount("");
        loadData();
      }
    } catch {
      queueBillLocally(payload, totals.grand);
    } finally {
      setSubmitting(false);
    }
  };

  checkoutRef.current = () => {
    if (!submitting && cart.length > 0) {
      void handleCheckout();
    }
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
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          POS Billing Counter
        </h1>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">F2: Search</span>
          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">Enter: Scan Add</span>
          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">F8: Checkout</span>
          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">Esc: Clear</span>
        </div>
      </div>

      {(!isOnline || offlineQueue.length > 0) && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {!isOnline
                ? `You are offline. ${offlineQueue.length} pending bill(s) queued locally.`
                : `${offlineQueue.length} offline bill(s) waiting to sync.`}
            </span>
          </div>
          {isOnline && offlineQueue.length > 0 && (
            <Button
              size="sm"
              variant="accent"
              disabled={syncing}
              onClick={syncOfflineQueue}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>
                {syncing
                  ? "Syncing..."
                  : `Sync Pending Bills (${offlineQueue.length})`}
              </span>
            </Button>
          )}
        </div>
      )}

      {infoMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {infoMsg}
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
                  <div className="text-[11px] text-slate-500">
                    SKU: {p.sku} • GST {p.gstPercent}%
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-bold text-primary-900 text-sm">
                    {formatINR(calcTierPrice(p.sellingPrice, priceTier))}
                  </span>
                  <Badge variant={p.stockQty <= 0 ? "danger" : p.stockQty <= 5 ? "warning" : "success"}>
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
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  Click any item on the left to add it to the bill.
                </p>
              ) : (
                cart.map((c) => (
                  <div
                    key={c.productId}
                    className="border border-slate-200 rounded-lg p-2.5 bg-slate-50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-slate-900 truncate">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatINR(c.unitPrice)} / {c.unit}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(c.productId, -1)}
                        className="p-1 rounded border bg-white"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold px-1.5">{c.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(c.productId, 1)}
                        className="p-1 rounded border bg-white"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(c.productId, -c.quantity)}
                        className="p-1 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      setPointsToRedeem("0");
                    }}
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
                    <option value="CARD">Card</option>
                    <option value="CREDIT">Credit (Udhaar)</option>
                  </Select>
                </div>
              </div>

              {selectedCustomer?.category === "DEALER" && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-[11px] text-blue-900 flex items-center justify-between">
                  <span>Dealer Auto-Discount Applied</span>
                  <Badge variant="info">{dealerDiscountPct}% OFF</Badge>
                </div>
              )}

              {selectedCustomer?.category === "REGULAR" && rewardSettings.isEnabled && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] space-y-1.5">
                  <div className="flex justify-between font-semibold text-emerald-900">
                    <span>Points Balance: {totals.customerBalance} pts</span>
                    <span>Est. Earn: +{totals.estimatedEarnPts} pts</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min="0"
                      max={totals.maxRedeemablePts}
                      value={pointsToRedeem}
                      onChange={(e) => setPointsToRedeem(e.target.value)}
                      placeholder="Redeem points"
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
                  {!totals.redemption.valid && (
                    <p className="text-rose-700">{totals.redemption.error}</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Discount (₹)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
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
                  <span>Subtotal:</span>
                  <strong>{formatINR(totals.subtotal)}</strong>
                </div>
                {totals.dealerDisc > 0 && (
                  <div className="flex justify-between text-blue-700">
                    <span>Dealer Discount ({dealerDiscountPct}%):</span>
                    <strong>-{formatINR(totals.dealerDisc)}</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>GST Tax:</span>
                  <strong>{formatINR(totals.tax)}</strong>
                </div>
                {totals.redemption.discountRupees > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Rewards ({totals.redemption.pointsRedeemed} pts):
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
                {submitting ? "Generating Bill..." : "Complete Sale & Print Invoice"}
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
