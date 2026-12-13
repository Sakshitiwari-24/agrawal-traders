"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  Search,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { CustomerRewardSummaryDialog } from "@/components/admin/CustomerRewardSummaryDialog";
import { useToast } from "@/components/providers/AppProviders";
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
import { DEFAULT_REWARD_CONFIG, type RewardProgramConfig } from "@/lib/rewards";
import { formatINR } from "@/lib/utils";

interface RedemptionRow {
  id: string;
  customerId: string;
  points: number;
  rupeeValue: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "FULFILLED" | "CANCELLED";
  customerNote: string | null;
  adminNote: string | null;
  requestedAt: string;
  processedAt: string | null;
  fulfilledInvoiceId: string | null;
  customer: {
    id: string;
    name: string;
    phone: string;
    category: string;
    rewardAccount: { pointsBalance: number; lifetimePoints: number } | null;
  };
  fulfilledInvoice: { id: string; invoiceNumber: string } | null;
  customerStats?: {
    totalBalance: number;
    lockedPoints: number;
    leftPoints: number;
    usedPoints: number;
  };
}

interface RegularCustomerOption {
  id: string;
  name: string;
  phone: string;
  rewardAccount?: { pointsBalance: number } | null;
}

function statusVariant(
  status: RedemptionRow["status"]
): "default" | "success" | "warning" | "danger" | "info" {
  switch (status) {
    case "FULFILLED":
      return "success";
    case "APPROVED":
      return "info";
    case "PENDING":
      return "warning";
    case "REJECTED":
    case "CANCELLED":
      return "danger";
    default:
      return "default";
  }
}

function RedeemAdminContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialQ = searchParams.get("q") || "";
  const [searchInput, setSearchInput] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RedemptionRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState({
    pendingCount: 0,
    pendingPoints: 0,
    fulfilledThisMonthCount: 0,
    fulfilledThisMonthPoints: 0,
    totalPointsUsed: 0,
  });
  const [settings, setSettings] = useState<RewardProgramConfig>(
    DEFAULT_REWARD_CONFIG
  );

  // Action modals
  const [detailTarget, setDetailTarget] = useState<RedemptionRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RedemptionRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [fulfilTarget, setFulfilTarget] = useState<RedemptionRow | null>(null);
  const [fulfilNote, setFulfilNote] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Walk-in creation
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [regularCustomers, setRegularCustomers] = useState<RegularCustomerOption[]>([]);
  const [walkInCustomerId, setWalkInCustomerId] = useState("");
  const [walkInPoints, setWalkInPoints] = useState("");
  const [walkInNote, setWalkInNote] = useState("");
  const [creatingWalkIn, setCreatingWalkIn] = useState(false);

  // Customer summary modal
  const [summaryCustomerId, setSummaryCustomerId] = useState<string | null>(null);

  // 300ms debounced search synced with URL
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setDebouncedQ(trimmed);
      setPage(1);
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");
      const nextUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
      router.replace(nextUrl, { scroll: false });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, pathname, router, searchParams]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        page: String(page),
        pageSize: "25",
      });
      if (debouncedQ) params.set("q", debouncedQ);
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const res = await fetch(`/api/rewards/redemptions?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load redemption requests");
      const data = await res.json();
      setRows(data.redemptions || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalCount(data.pagination?.total || 0);
      if (data.summary) setSummary(data.summary);
      if (data.settings) setSettings(data.settings);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load", "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, debouncedQ, from, to, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openWalkInDialog = async () => {
    setWalkInOpen(true);
    if (regularCustomers.length === 0) {
      const res = await fetch("/api/customers?category=REGULAR");
      if (res.ok) {
        const list = (await res.json()) as RegularCustomerOption[];
        setRegularCustomers(Array.isArray(list) ? list : []);
      }
    }
  };

  const handleAction = async (
    id: string,
    action: "APPROVE" | "REJECT" | "FULFIL" | "CANCEL",
    adminNote?: string
  ) => {
    setProcessingId(id);
    try {
      const res = await fetch(`/api/rewards/redemptions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, adminNote }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      toast(`Redemption ${action.toLowerCase()}ed`, "success");
      setRejectTarget(null);
      setRejectReason("");
      setFulfilTarget(null);
      setFulfilNote("");
      setDetailTarget(null);
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingWalkIn(true);
    try {
      const res = await fetch("/api/rewards/redemptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: walkInCustomerId,
          points: Number(walkInPoints),
          customerNote: walkInNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create redemption");
      toast("Walk-in redemption request created", "success");
      setWalkInOpen(false);
      setWalkInCustomerId("");
      setWalkInPoints("");
      setWalkInNote("");
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to create", "error");
    } finally {
      setCreatingWalkIn(false);
    }
  };

  const previewWalkInRupees =
    (Math.trunc(Number(walkInPoints) || 0) * settings.pointValueInRupees) || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Reward Redemptions
          </h1>
          <p className="text-sm text-slate-500">
            Approve, reject, or fulfil REGULAR customer point redemption requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/rewards">
            <Button variant="outline">Back to Rewards</Button>
          </Link>
          <Button onClick={openWalkInDialog}>
            <Plus className="w-4 h-4" /> Walk-in Redemption
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Requests</p>
              <p className="font-heading text-2xl font-bold text-amber-600 mt-1">
                {summary.pendingCount}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Points</p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                {summary.pendingPoints} pts
              </p>
              <p className="text-[11px] text-slate-400">
                Worth {formatINR(summary.pendingPoints * settings.pointValueInRupees)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Fulfilled This Month
              </p>
              <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                {summary.fulfilledThisMonthCount}
              </p>
              <p className="text-[11px] text-slate-400">
                {summary.fulfilledThisMonthPoints} pts redeemed
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-end">
          <div className="flex-1 relative">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Search Customer (Name, Phone, or ID)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by customer name, phone or ID..."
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
          </div>

          <div className="w-full lg:w-44">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Status
            </label>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="FULFILLED">Fulfilled</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>

          <div className="w-full lg:w-40">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              From Date
            </label>
            <Input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="w-full lg:w-40">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              To Date
            </label>
            <Input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">Requested</TableHead>
                <TableHead className="text-right">Points Used</TableHead>
                <TableHead className="text-right">Points Left</TableHead>
                <TableHead className="text-right">₹ Value</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-10 text-slate-400">
                    Loading redemption requests...
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-10 text-slate-400">
                    {debouncedQ
                      ? `No redemption requests match "${debouncedQ}".`
                      : "No redemption requests found."}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => {
                  const usedPts = r.customerStats?.usedPoints ?? 0;
                  const leftPts =
                    r.customerStats?.leftPoints ??
                    r.customer.rewardAccount?.pointsBalance ??
                    0;
                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setSummaryCustomerId(r.customerId)}
                          className="font-semibold text-primary-900 hover:underline text-left"
                        >
                          {r.customer.name}
                        </button>
                        <div className="text-[11px] text-slate-400">
                          Total Bal: {r.customer.rewardAccount?.pointsBalance ?? 0} pts
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {r.customer.phone}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-primary-900">
                        {r.points} pts
                      </TableCell>
                      <TableCell className="text-right font-semibold text-slate-700">
                        {usedPts} pts
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700">
                        {leftPts} pts
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700">
                        {formatINR(r.rupeeValue)}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(r.requestedAt).toLocaleDateString("en-IN")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(r.status)}>
                          {r.status === "FULFILLED"
                            ? "FULFILLED (Used)"
                            : r.status === "APPROVED"
                            ? "APPROVED (Reserved)"
                            : r.status === "REJECTED"
                            ? "REJECTED (Released)"
                            : r.status}
                        </Badge>
                      </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDetailTarget(r)}
                          title="View details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        {r.status === "PENDING" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={processingId === r.id}
                            onClick={() => handleAction(r.id, "APPROVE")}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Approve
                          </Button>
                        )}
                        {(r.status === "PENDING" || r.status === "APPROVED") && (
                          <>
                            <Button
                              size="sm"
                              disabled={processingId === r.id}
                              onClick={() => {
                                setFulfilTarget(r);
                                setFulfilNote("");
                              }}
                            >
                              Fulfil
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={processingId === r.id}
                              onClick={() => {
                                setRejectTarget(r);
                                setRejectReason("");
                              }}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
              )}
            </TableBody>
          </Table>
        </CardContent>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-600">
            <span>
              Showing page {page} of {totalPages} ({totalCount} total)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Details Dialog */}
      <Dialog
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title="Redemption Request Details"
      >
        {detailTarget && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="font-semibold">{detailTarget.customer.name}</p>
                <p className="text-xs text-slate-500">{detailTarget.customer.phone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <Badge variant={statusVariant(detailTarget.status)}>
                  {detailTarget.status}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500">Points Requested</p>
                <p className="font-bold text-primary-900">{detailTarget.points} pts</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Rupee Value</p>
                <p className="font-bold text-emerald-700">
                  {formatINR(detailTarget.rupeeValue)}
                </p>
              </div>
            </div>
            {detailTarget.customerNote && (
              <div>
                <p className="text-xs font-semibold text-slate-500">Customer Note</p>
                <p className="text-slate-700 mt-0.5">{detailTarget.customerNote}</p>
              </div>
            )}
            {detailTarget.adminNote && (
              <div>
                <p className="text-xs font-semibold text-slate-500">Admin Note</p>
                <p className="text-slate-700 mt-0.5">{detailTarget.adminNote}</p>
              </div>
            )}
            {detailTarget.processedAt && (
              <p className="text-xs text-slate-500">
                Processed on{" "}
                {new Date(detailTarget.processedAt).toLocaleString("en-IN")}
              </p>
            )}
            {detailTarget.fulfilledInvoice && (
              <p className="text-xs text-primary-800 font-semibold">
                Linked Invoice: {detailTarget.fulfilledInvoice.invoiceNumber}
              </p>
            )}
            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setDetailTarget(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Reject Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Redemption Request"
      >
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Rejecting <strong>{rejectTarget.points} pts</strong> request for{" "}
              <strong>{rejectTarget.customer.name}</strong> will release their reserved
              points back to available balance.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Rejection Reason *
              </label>
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter reason (min 3 characters)..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={
                  processingId === rejectTarget.id || rejectReason.trim().length < 3
                }
                onClick={() =>
                  handleAction(rejectTarget.id, "REJECT", rejectReason.trim())
                }
              >
                Confirm Reject
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Fulfil Dialog */}
      <Dialog
        open={Boolean(fulfilTarget)}
        onClose={() => setFulfilTarget(null)}
        title="Mark Redemption Fulfilled"
      >
        {fulfilTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Confirm fulfilling <strong>{fulfilTarget.points} pts</strong> (
              {formatINR(fulfilTarget.rupeeValue)}) for{" "}
              <strong>{fulfilTarget.customer.name}</strong>. This deducts{" "}
              {fulfilTarget.points} points from their reward ledger immediately.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Fulfilment Note (optional)
              </label>
              <Input
                value={fulfilNote}
                onChange={(e) => setFulfilNote(e.target.value)}
                placeholder="e.g. Adjusted against counter cash/bill"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFulfilTarget(null)}>
                Cancel
              </Button>
              <Button
                disabled={processingId === fulfilTarget.id}
                onClick={() =>
                  handleAction(fulfilTarget.id, "FULFIL", fulfilNote.trim())
                }
              >
                Confirm &amp; Deduct Points
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Walk-in Redemption Dialog */}
      <Dialog
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="Create Walk-in Redemption"
      >
        <form onSubmit={handleCreateWalkIn} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              REGULAR Customer *
            </label>
            <Select
              required
              value={walkInCustomerId}
              onChange={(e) => setWalkInCustomerId(e.target.value)}
            >
              <option value="">Select REGULAR customer...</option>
              {regularCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) — {c.rewardAccount?.pointsBalance ?? 0} pts
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Points to Redeem (Min {settings.minPointsToRedeem}) *
            </label>
            <Input
              type="number"
              required
              min={settings.minPointsToRedeem}
              value={walkInPoints}
              onChange={(e) => setWalkInPoints(e.target.value)}
              placeholder="e.g. 100"
            />
            {previewWalkInRupees > 0 && (
              <p className="text-xs text-emerald-700 font-semibold mt-1">
                Value: {formatINR(previewWalkInRupees)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Note (optional)
            </label>
            <Input
              value={walkInNote}
              onChange={(e) => setWalkInNote(e.target.value)}
              placeholder="Counter request note"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWalkInOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={creatingWalkIn}>
              {creatingWalkIn ? "Creating..." : "Create Request"}
            </Button>
          </div>
        </form>
      </Dialog>

      <CustomerRewardSummaryDialog
        customerId={summaryCustomerId}
        onClose={() => setSummaryCustomerId(null)}
      />
    </div>
  );
}

export default function AdminRedeemPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-400">
          Loading redemptions...
        </div>
      }
    >
      <RedeemAdminContent />
    </Suspense>
  );
}
