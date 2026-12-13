"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  Award,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { CustomerRewardSummaryDialog } from "@/components/admin/CustomerRewardSummaryDialog";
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
import {
  calculateEarnedPoints,
  DEFAULT_REWARD_CONFIG,
  type RewardProgramConfig,
} from "@/lib/rewards";
import { formatINR } from "@/lib/utils";

interface ReceiptQueueRow {
  id: string;
  customerId: string;
  billNumber: string;
  purchaseDate: string;
  claimedAmount: number;
  approvedAmount: number | null;
  pointsAwarded: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  uploadedByRole: string;
  attemptCount?: number;
  lastEditedAt?: string | null;
  customerNote?: string | null;
  imageUrl: string;
  fileMimeType: string;
  createdAt: string;
  customer: {
    id: string;
    name: string;
    phone: string;
    category: string;
    rewardAccount: { pointsBalance: number } | null;
  };
}

interface RegularCustomerRow {
  id: string;
  name: string;
  phone: string;
  rewardAccount: { pointsBalance: number; lifetimePoints: number } | null;
  expiringSoon: number;
  _count: { purchaseReceipts: number; sales: number };
}

interface LedgerRow {
  id: string;
  type: "EARN" | "REDEEM" | "ADJUST" | "EXPIRE";
  points: number;
  reason: string;
  expiresAt: string | null;
  createdByName: string | null;
  createdAt: string;
  customer: { id: string; name: string; phone: string };
  receipt: { id: string; billNumber: string } | null;
  sale: { id: string; invoiceNumber: string } | null;
}

function AdminRewardsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const initialQ = searchParams.get("q") || "";
  const [searchInput, setSearchInput] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [summaryCustomerId, setSummaryCustomerId] = useState<string | null>(null);
  const [tab, setTab] = useState<"queue" | "customers" | "ledger" | "settings">(
    "queue"
  );
  const [loading, setLoading] = useState(true);

  const [queueFilter, setQueueFilter] = useState<
    "PENDING" | "APPROVED" | "REJECTED" | "ALL"
  >("ALL");
  const [receipts, setReceipts] = useState<ReceiptQueueRow[]>([]);
  const [customers, setCustomers] = useState<RegularCustomerRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [ledgerType, setLedgerType] = useState("ALL");
  const [ledgerCustomerId, setLedgerCustomerId] = useState("");
  const [ledgerViewMode, setLedgerViewMode] = useState<"customer" | "date">(
    "customer"
  );

  const [settings, setSettings] =
    useState<RewardProgramConfig>(DEFAULT_REWARD_CONFIG);
  const [savingSettings, setSavingSettings] = useState(false);

  // Review Dialog
  const [reviewItem, setReviewItem] = useState<ReceiptQueueRow | null>(null);
  const [zoom, setZoom] = useState(1);
  const [approvedAmount, setApprovedAmount] = useState("");
  const [pointsOverride, setPointsOverride] = useState("");
  const [pointsManuallyEdited, setPointsManuallyEdited] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewing, setReviewing] = useState(false);

  // Quick Manual Adjust Dialog
  const [adjTarget, setAdjTarget] = useState<RegularCustomerRow | null>(null);
  const [adjPoints, setAdjPoints] = useState("50");
  const [adjReason, setAdjReason] = useState("");
  const [adjSaving, setAdjSaving] = useState(false);

  const [expiringJobRunning, setExpiringJobRunning] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setDebouncedQ(trimmed);
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");
      const nextUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
      router.replace(nextUrl, { scroll: false });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, pathname, router, searchParams]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const rParams = new URLSearchParams({ status: queueFilter });
      if (debouncedQ) rParams.set("q", debouncedQ);
      const lParams = new URLSearchParams();
      if (ledgerType !== "ALL") lParams.set("type", ledgerType);
      if (ledgerCustomerId) lParams.set("customerId", ledgerCustomerId);
      if (debouncedQ) lParams.set("q", debouncedQ);

      const [rRes, lRes, sRes] = await Promise.all([
        fetch(`/api/rewards/receipts?${rParams.toString()}`),
        fetch(`/api/rewards/ledger?${lParams.toString()}`),
        fetch("/api/rewards/settings"),
      ]);

      if (rRes.ok) {
        const rJson = await rRes.json();
        setReceipts(rJson.receipts ?? []);
      }
      if (lRes.ok) {
        const lJson = await lRes.json();
        setCustomers(lJson.customers ?? []);
        setLedger(lJson.transactions ?? []);
      }
      if (sRes.ok) {
        const sJson = await sRes.json();
        if (sJson.settings) setSettings(sJson.settings);
      }
    } finally {
      setLoading(false);
    }
  }, [queueFilter, ledgerType, ledgerCustomerId, debouncedQ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openReview = (item: ReceiptQueueRow) => {
    setReviewItem(item);
    setZoom(1);
    const amt = item.approvedAmount ?? item.claimedAmount;
    setApprovedAmount(String(amt));
    setPointsOverride(
      String(
        item.pointsAwarded !== null
          ? item.pointsAwarded
          : calculateEarnedPoints(amt, settings)
      )
    );
    setPointsManuallyEdited(false);
    setRejectionReason("");
  };

  const handleApprovedAmtChange = (val: string) => {
    setApprovedAmount(val);
    if (!pointsManuallyEdited) {
      const autoPts = calculateEarnedPoints(Number(val) || 0, settings);
      setPointsOverride(String(autoPts));
    }
  };

  const handleApproveReceipt = async () => {
    if (!reviewItem) return;
    setReviewing(true);
    try {
      const res = await fetch(`/api/rewards/receipts/${reviewItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          approvedAmount: Number(approvedAmount),
          pointsAwarded: Number(pointsOverride),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Approval failed", "error");
        return;
      }
      toast(`Receipt approved (+${pointsOverride} pts)!`, "success");
      setReviewItem(null);
      await loadAll();
    } finally {
      setReviewing(false);
    }
  };

  const handleRejectReceipt = async () => {
    if (!reviewItem) return;
    if (rejectionReason.trim().length < 3) {
      toast("Please enter a rejection reason (min 3 characters).", "error");
      return;
    }
    setReviewing(true);
    try {
      const res = await fetch(`/api/rewards/receipts/${reviewItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          rejectionReason: rejectionReason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Rejection failed", "error");
        return;
      }
      toast("Receipt rejected with reason.", "info");
      setReviewItem(null);
      await loadAll();
    } finally {
      setReviewing(false);
    }
  };

  const handleQuickAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjTarget) return;
    setAdjSaving(true);
    try {
      const res = await fetch("/api/rewards/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: adjTarget.id,
          points: Number(adjPoints),
          reason: adjReason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Failed to adjust points", "error");
        return;
      }
      toast("Points updated!", "success");
      setAdjTarget(null);
      setAdjReason("");
      await loadAll();
    } finally {
      setAdjSaving(false);
    }
  };

  const handleRunExpiry = async () => {
    setExpiringJobRunning(true);
    try {
      const res = await fetch("/api/rewards/expire", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Expiry job failed", "error");
        return;
      }
      toast(
        `Expiry job done: ${json.totalPointsExpired ?? 0} pts expired across ${
          json.customersProcessed ?? 0
        } customer(s).`,
        "info"
      );
      await loadAll();
    } finally {
      setExpiringJobRunning(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/rewards/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Failed to save reward settings", "error");
        return;
      }
      if (json.settings) setSettings(json.settings);
      toast("Reward settings updated!", "success");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Rewards &amp; Receipt Verification
          </h1>
          <p className="text-xs text-slate-500">
            Review customer receipt uploads, manage points ledgers, run expiry, and configure loyalty rules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRunExpiry}
            disabled={expiringJobRunning}
          >
            <Clock className="w-4 h-4" />
            <span>
              {expiringJobRunning ? "Running Expiry..." : "Run Expiry Job"}
            </span>
          </Button>
          <Button variant="outline" size="sm" onClick={loadAll}>
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Server-side Customer Search (Name, Phone, ID) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search customer by name, phone, or ID..."
            className="pl-9 pr-9"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <Link href="/admin/rewards/redeem">
          <Button variant="outline" size="sm">
            Go to Redeem Requests
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: "queue", label: "Review Queue" },
            { id: "customers", label: `Customers' Points (${customers.length})` },
            { id: "ledger", label: `Ledger (${ledger.length})` },
            { id: "settings", label: "Settings" },
          ] as const
        ).map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? "primary" : "outline"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "queue" && (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Receipt Upload Queue ({receipts.length})</CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={`/api/rewards/export?type=receipts&format=csv&status=${queueFilter}&q=${encodeURIComponent(debouncedQ)}`}
              >
                <Button size="sm" variant="outline">
                  <Download className="w-3.5 h-3.5" /> CSV
                </Button>
              </a>
              <a
                href={`/api/rewards/export?type=receipts&format=xlsx&status=${queueFilter}&q=${encodeURIComponent(debouncedQ)}`}
              >
                <Button size="sm" variant="outline">
                  <Download className="w-3.5 h-3.5" /> XLSX
                </Button>
              </a>
              <a
                href={`/api/rewards/export?type=zip&status=${queueFilter}&q=${encodeURIComponent(debouncedQ)}`}
              >
                <Button size="sm" variant="outline">
                  <Archive className="w-3.5 h-3.5" /> Download ZIP
                </Button>
              </a>
              {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map(
                (st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={queueFilter === st ? "accent" : "outline"}
                    onClick={() => setQueueFilter(st)}
                  >
                    {st}
                  </Button>
                )
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Loading receipts...
              </div>
            ) : receipts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No {queueFilter.toLowerCase()} receipts found.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Bill #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Claimed</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {receipts.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setSummaryCustomerId(r.customer.id)}
                          className="font-semibold text-primary-900 hover:underline text-left"
                        >
                          {r.customer.name}
                        </button>
                        <div className="text-[11px] text-slate-400">
                          {r.customer.phone} • Bal: {r.customer.rewardAccount?.pointsBalance ?? 0} pts • {r.uploadedByRole}
                        </div>
                        {((r.attemptCount ?? 1) > 1 || r.lastEditedAt) && (
                          <div className="mt-1">
                            <Badge variant="info">
                              Edited / Re-uploaded (Attempt #{r.attemptCount ?? 2})
                            </Badge>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {r.billNumber}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {new Date(r.purchaseDate).toLocaleDateString("en-IN")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(r.claimedAmount)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            r.status === "APPROVED"
                              ? "success"
                              : r.status === "REJECTED"
                              ? "danger"
                              : "warning"
                          }
                        >
                          {r.status}
                          {r.status === "APPROVED" &&
                            ` (+${r.pointsAwarded ?? 0} pts)`}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap space-x-1.5">
                        <a
                          href={`${r.imageUrl}?download=1`}
                          title="Download receipt file"
                          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <Button
                          size="sm"
                          variant={r.status === "PENDING" ? "accent" : "outline"}
                          onClick={() => openReview(r)}
                        >
                          {r.status === "PENDING" ? "Review & Verify" : "Inspect"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "customers" && (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>REGULAR Customers &amp; Points Balances</CardTitle>
            <div className="flex gap-2">
              <a
                href={`/api/rewards/export?type=customers&format=csv&q=${encodeURIComponent(debouncedQ)}`}
              >
                <Button size="sm" variant="outline">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </Button>
              </a>
              <a
                href={`/api/rewards/export?type=customers&format=xlsx&q=${encodeURIComponent(debouncedQ)}`}
              >
                <Button size="sm" variant="outline">
                  <Download className="w-3.5 h-3.5" /> Export XLSX
                </Button>
              </a>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Current Balance</TableHead>
                  <TableHead className="text-right">Lifetime Points</TableHead>
                  <TableHead className="text-right">Expiring (30d)</TableHead>
                  <TableHead className="text-right">Receipts / Bills</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-slate-400 py-8"
                    >
                      No REGULAR customers yet. Assign category REGULAR in Customers.
                    </TableCell>
                  </TableRow>
                ) : (
                  customers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setSummaryCustomerId(c.id)}
                          className="font-semibold text-primary-900 hover:underline text-left"
                        >
                          {c.name}
                        </button>
                        <div className="text-[11px] text-slate-400">
                          {c.phone}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-700">
                        {c.rewardAccount?.pointsBalance ?? 0} pts
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-600">
                        {c.rewardAccount?.lifetimePoints ?? 0} pts
                      </TableCell>
                      <TableCell className="text-right text-xs text-amber-700 font-semibold">
                        {c.expiringSoon} pts
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-500">
                        {c._count.purchaseReceipts} receipts / {c._count.sales} bills
                      </TableCell>
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAdjTarget(c);
                            setAdjPoints("50");
                            setAdjReason("");
                          }}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Adjust</span>
                        </Button>
                        <Link href={`/admin/customers/${c.id}`}>
                          <Button size="sm" variant="outline">
                            Profile
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {tab === "ledger" && (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Rewards Transaction Ledger (Customer-wise)</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setLedgerViewMode("customer")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    ledgerViewMode === "customer"
                      ? "bg-white text-primary-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Customer-wise
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerViewMode("date")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    ledgerViewMode === "date"
                      ? "bg-white text-primary-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Date-wise
                </button>
              </div>
              <Select
                value={ledgerCustomerId}
                onChange={(e) => setLedgerCustomerId(e.target.value)}
                className="w-56"
              >
                <option value="">All Customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) — {c.rewardAccount?.pointsBalance ?? 0} pts
                  </option>
                ))}
              </Select>
              <a
                href={`/api/rewards/export?type=ledger&format=csv&ledgerType=${ledgerType}&customerId=${encodeURIComponent(ledgerCustomerId)}&q=${encodeURIComponent(debouncedQ)}`}
              >
                <Button size="sm" variant="outline">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </Button>
              </a>
              <Select
                value={ledgerType}
                onChange={(e) => setLedgerType(e.target.value)}
                className="w-36"
              >
                <option value="ALL">All Types</option>
                <option value="EARN">EARN</option>
                <option value="REDEEM">REDEEM</option>
                <option value="ADJUST">ADJUST</option>
                <option value="EXPIRE">EXPIRE</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Reason / Reference</TableHead>
                  <TableHead>By</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledger.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-slate-400 py-8"
                    >
                      No ledger transactions found.
                    </TableCell>
                  </TableRow>
                ) : ledgerViewMode === "customer" ? (
                  Object.values(
                    ledger.reduce<
                      Record<
                        string,
                        {
                          customer: { id: string; name: string; phone: string };
                          rows: LedgerRow[];
                          netPoints: number;
                        }
                      >
                    >((acc, tx) => {
                      if (!acc[tx.customer.id]) {
                        acc[tx.customer.id] = {
                          customer: tx.customer,
                          rows: [],
                          netPoints: 0,
                        };
                      }
                      acc[tx.customer.id].rows.push(tx);
                      acc[tx.customer.id].netPoints += tx.points;
                      return acc;
                    }, {})
                  )
                    .sort((a, b) => a.customer.name.localeCompare(b.customer.name))
                    .map((group) => (
                      <React.Fragment key={group.customer.id}>
                        <TableRow className="bg-slate-50/90 border-t-2 border-slate-200">
                          <TableCell colSpan={5} className="py-2.5">
                            <button
                              type="button"
                              onClick={() => setSummaryCustomerId(group.customer.id)}
                              className="font-semibold text-primary-900 hover:underline text-sm"
                            >
                              {group.customer.name}
                            </button>
                            <span className="ml-2 text-xs text-slate-500">
                              {group.customer.phone} • {group.rows.length} transaction(s)
                            </span>
                          </TableCell>
                          <TableCell className="text-right font-bold text-sm">
                            <span
                              className={
                                group.netPoints >= 0
                                  ? "text-emerald-700"
                                  : "text-rose-700"
                              }
                            >
                              Net: {group.netPoints > 0 ? `+${group.netPoints}` : group.netPoints} pts
                            </span>
                          </TableCell>
                        </TableRow>
                        {group.rows.map((tx) => (
                          <TableRow key={tx.id}>
                            <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                              {new Date(tx.createdAt).toLocaleString("en-IN")}
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">
                              {tx.customer.name}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  tx.type === "EARN"
                                    ? "success"
                                    : tx.type === "REDEEM"
                                    ? "info"
                                    : tx.type === "EXPIRE"
                                    ? "danger"
                                    : "warning"
                                }
                              >
                                {tx.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-slate-700">
                              <div>{tx.reason}</div>
                              {tx.expiresAt && (
                                <div className="text-[10px] text-slate-400">
                                  Expires:{" "}
                                  {new Date(tx.expiresAt).toLocaleDateString("en-IN")}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-slate-500">
                              {tx.createdByName || "System"}
                            </TableCell>
                            <TableCell
                              className={`text-right font-bold tabular-nums ${
                                tx.points >= 0 ? "text-emerald-700" : "text-rose-700"
                              }`}
                            >
                              {tx.points > 0 ? `+${tx.points}` : tx.points}
                            </TableCell>
                          </TableRow>
                        ))}
                      </React.Fragment>
                    ))
                ) : (
                  ledger.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/customers/${tx.customer.id}`}
                          className="font-semibold text-primary-900 hover:underline text-xs"
                        >
                          {tx.customer.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            tx.type === "EARN"
                              ? "success"
                              : tx.type === "REDEEM"
                              ? "info"
                              : tx.type === "EXPIRE"
                              ? "danger"
                              : "warning"
                          }
                        >
                          {tx.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        <div>{tx.reason}</div>
                        {tx.expiresAt && (
                          <div className="text-[10px] text-slate-400">
                            Expires:{" "}
                            {new Date(tx.expiresAt).toLocaleDateString("en-IN")}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {tx.createdByName || "System"}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        <span
                          className={
                            tx.points >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }
                        >
                          {tx.points > 0 ? `+${tx.points}` : tx.points}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {tab === "settings" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-accent-500" />
              <span>Rewards Program Rules</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.isEnabled}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, isEnabled: e.target.checked }))
                  }
                />
                <span>Enable Rewards Program</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Points per ₹1 spent (0.01 = 1 pt per ₹100)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.001"
                    value={settings.pointsPerRupee}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pointsPerRupee: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Point Value in Rupees (₹ per 1 pt)
                  </label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.1"
                    value={settings.pointValueInRupees}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pointValueInRupees: Number(e.target.value) || 1,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Minimum Points to Redeem
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={settings.minPointsToRedeem}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        minPointsToRedeem: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Max Redemption % Per Bill
                  </label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={settings.maxRedeemPercentPerBill}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        maxRedeemPercentPerBill: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Points Expiry (Months, 0 = Never)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={settings.expiryMonths}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        expiryMonths: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>

              <Button type="submit" disabled={savingSettings}>
                <Save className="w-4 h-4" />
                <span>
                  {savingSettings ? "Saving..." : "Save Rewards Settings"}
                </span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Large Receipt Review Modal */}
      <Dialog
        open={Boolean(reviewItem)}
        onClose={() => setReviewItem(null)}
        title={`Review Receipt #${reviewItem?.billNumber ?? ""}`}
        maxWidth="max-w-4xl"
      >
        {reviewItem && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Zoomable Image / PDF Viewer */}
            <div className="lg:col-span-7 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">
                  Receipt Document
                </span>
                {reviewItem.fileMimeType !== "application/pdf" && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </Button>
                    <span className="font-mono text-xs w-12 text-center">
                      {Math.round(zoom * 100)}%
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="h-[55vh] overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-2 flex justify-center items-start">
                {reviewItem.fileMimeType === "application/pdf" ? (
                  <iframe
                    src={reviewItem.imageUrl}
                    title="Receipt PDF"
                    className="w-full h-full bg-white rounded"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={reviewItem.imageUrl}
                    alt={`Receipt ${reviewItem.billNumber}`}
                    style={{
                      transform: `scale(${zoom})`,
                      transformOrigin: "top center",
                    }}
                    className="transition-transform max-w-full"
                  />
                )}
              </div>
            </div>

            {/* Right: Verification Controls */}
            <div className="lg:col-span-5 space-y-4 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <div className="font-bold text-sm text-slate-900">
                  {reviewItem.customer.name}
                </div>
                <div className="text-slate-600">
                  Phone: {reviewItem.customer.phone} • Current Balance:{" "}
                  <strong>
                    {reviewItem.customer.rewardAccount?.pointsBalance ?? 0} pts
                  </strong>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200">
                  <div>
                    <span className="text-slate-400">Bill #</span>
                    <div className="font-mono font-bold">
                      {reviewItem.billNumber}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Purchase Date</span>
                    <div className="font-semibold">
                      {new Date(reviewItem.purchaseDate).toLocaleDateString(
                        "en-IN"
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Claimed Amount</span>
                    <div className="font-bold text-primary-900">
                      {formatINR(reviewItem.claimedAmount)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Status</span>
                    <div>
                      <Badge
                        variant={
                          reviewItem.status === "APPROVED"
                            ? "success"
                            : reviewItem.status === "REJECTED"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {reviewItem.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {reviewItem.status === "PENDING" ? (
                <>
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3">
                    <div className="font-semibold text-emerald-900">
                      Approve &amp; Credit Points
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">
                        Approved Amount (₹)
                      </label>
                      <Input
                        type="number"
                        min="1"
                        step="0.01"
                        value={approvedAmount}
                        onChange={(e) => handleApprovedAmtChange(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">
                        Points to Credit (auto-calculated, editable override)
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={pointsOverride}
                        onChange={(e) => {
                          setPointsManuallyEdited(true);
                          setPointsOverride(e.target.value);
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={reviewing}
                      onClick={handleApproveReceipt}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {reviewing
                          ? "Approving..."
                          : `Approve (+${pointsOverride || 0} pts)`}
                      </span>
                    </Button>
                  </div>

                  <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 space-y-2.5">
                    <div className="font-semibold text-rose-900">
                      Or Reject Receipt
                    </div>
                    <Input
                      placeholder="Mandatory rejection reason (e.g. Blurry bill / Cancelled)"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-rose-300 text-rose-700 hover:bg-rose-100"
                      disabled={reviewing}
                      onClick={handleRejectReceipt}
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject Receipt</span>
                    </Button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 p-3 space-y-1 text-slate-700">
                  {reviewItem.status === "APPROVED" ? (
                    <>
                      <div>
                        Approved Amount:{" "}
                        <strong>
                          {formatINR(reviewItem.approvedAmount ?? 0)}
                        </strong>
                      </div>
                      <div>
                        Points Awarded:{" "}
                        <strong className="text-emerald-700">
                          +{reviewItem.pointsAwarded ?? 0} pts
                        </strong>
                      </div>
                      <div className="pt-2 mt-2 border-t border-slate-200 space-y-2">
                        <div className="text-[11px] font-semibold text-rose-800">
                          Reject &amp; Reverse Auto-Credited Points
                        </div>
                        <Input
                          placeholder="Reason for rejecting / reversing points..."
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full border-rose-300 text-rose-700 hover:bg-rose-100"
                          disabled={reviewing}
                          onClick={handleRejectReceipt}
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Reject &amp; Reverse Points</span>
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="text-rose-700">
                      Rejection Reason:{" "}
                      <strong>{reviewItem.rejectionReason || "—"}</strong>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Manual Adjust Dialog */}
      <Dialog
        open={Boolean(adjTarget)}
        onClose={() => setAdjTarget(null)}
        title={`Adjust Points — ${adjTarget?.name ?? ""}`}
      >
        <form onSubmit={handleQuickAdjust} className="space-y-3">
          <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
            Current Balance:{" "}
            <strong>{adjTarget?.rewardAccount?.pointsBalance ?? 0} pts</strong>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Points (+/- integer) *
            </label>
            <Input
              type="number"
              required
              value={adjPoints}
              onChange={(e) => setAdjPoints(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Mandatory Reason *
            </label>
            <Input
              required
              minLength={3}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Reason for manual adjustment"
            />
          </div>
          <Button type="submit" disabled={adjSaving} className="w-full">
            {adjSaving ? "Saving..." : "Apply Ledger Adjustment"}
          </Button>
        </form>
      </Dialog>

      <CustomerRewardSummaryDialog
        customerId={summaryCustomerId}
        onClose={() => setSummaryCustomerId(null)}
      />
    </div>
  );
}

export default function AdminRewardsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading rewards...
        </div>
      }
    >
      <AdminRewardsContent />
    </Suspense>
  );
}
