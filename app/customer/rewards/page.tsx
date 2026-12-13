"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Gift,
  Pencil,
  Trash2,
  TrendingUp,
  Upload,
  XCircle,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface RewardTx {
  id: string;
  type: "EARN" | "REDEEM" | "ADJUST" | "EXPIRE";
  points: number;
  reason: string;
  expiresAt: string | null;
  createdAt: string;
}

interface ReceiptItem {
  id: string;
  billNumber: string;
  purchaseDate: string;
  claimedAmount: number;
  approvedAmount: number | null;
  pointsAwarded: number | null;
  customerNote?: string | null;
  attemptCount?: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  reviewedAt: string | null;
  imageUrl: string;
}

interface RedemptionRequestItem {
  id: string;
  points: number;
  rupeeValue: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "FULFILLED" | "CANCELLED";
  customerNote: string | null;
  adminNote: string | null;
  requestedAt: string;
  processedAt: string | null;
  fulfilledInvoice?: { id: string; invoiceNumber: string } | null;
}

interface RewardsMePayload {
  customer: {
    id: string;
    name: string;
    phone: string;
    category: string;
  };
  account: {
    pointsBalance: number;
    lifetimePoints: number;
    lockedPoints?: number;
    availablePoints?: number;
    redeemedTotal?: number;
  };
  expiringSoon: number;
  settings: {
    isEnabled: boolean;
    pointsPerRupee: number;
    pointValueInRupees: number;
    minPointsToRedeem: number;
    maxRedeemPercentPerBill: number;
    expiryMonths: number;
  };
  transactions: RewardTx[];
  receipts: ReceiptItem[];
  redemptions?: RedemptionRequestItem[];
  notifications: ReceiptItem[];
}

export default function CustomerRewardsPage() {
  const { toast } = useToast();
  const [data, setData] = useState<RewardsMePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState("");
  const [redeemNote, setRedeemNote] = useState("");
  const [submittingRedeem, setSubmittingRedeem] = useState(false);

  // Receipt Edit / Re-upload & Delete state
  const [editReceipt, setEditReceipt] = useState<ReceiptItem | null>(null);
  const [editBillNumber, setEditBillNumber] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteReceipt, setDeleteReceipt] = useState<ReceiptItem | null>(null);
  const [deletingReceipt, setDeletingReceipt] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rewards/me");
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading your rewards summary...
      </div>
    );
  }

  if (forbidden || !data) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <Award className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="font-heading text-lg font-bold text-slate-900">
            Rewards Not Available
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            The loyalty rewards portal is available only for Regular customer accounts. Please contact Agrawal Traders if you would like to enroll.
          </p>
          <Link href="/customer">
            <Button variant="outline" size="sm">
              Back to Catalogue
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const availablePoints =
    data.account.availablePoints ??
    Math.max(0, data.account.pointsBalance - (data.account.lockedPoints ?? 0));
  const lockedPoints = data.account.lockedPoints ?? 0;
  const redeemedTotal = data.account.redeemedTotal ?? 0;

  const pointRupees =
    Math.round(
      availablePoints * data.settings.pointValueInRupees * 100
    ) / 100;

  const handleSubmitRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRedeem(true);
    try {
      const res = await fetch("/api/rewards/redemptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          points: Number(redeemPoints),
          customerNote: redeemNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Redemption request failed", "error");
        return;
      }
      toast("Redemption request submitted!", "success");
      setRedeemOpen(false);
      setRedeemPoints("");
      setRedeemNote("");
      load();
    } finally {
      setSubmittingRedeem(false);
    }
  };

  const openEditReceipt = (r: ReceiptItem) => {
    setEditReceipt(r);
    setEditBillNumber(r.billNumber);
    setEditDate(new Date(r.purchaseDate).toISOString().slice(0, 10));
    setEditAmount(String(r.claimedAmount));
    setEditNote(r.customerNote || "");
    setEditFile(null);
  };

  const handleSaveReceiptEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReceipt) return;
    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append("billNumber", editBillNumber.trim());
      fd.append("purchaseDate", editDate);
      fd.append("claimedAmount", editAmount);
      fd.append("customerNote", editNote.trim());
      if (editFile) fd.append("file", editFile);

      const res = await fetch(`/api/rewards/receipts/${editReceipt.id}`, {
        method: "PATCH",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Failed to update receipt", "error");
        return;
      }
      toast(
        editReceipt.status === "REJECTED"
          ? "Receipt resubmitted for review!"
          : "Receipt updated!",
        "success"
      );
      setEditReceipt(null);
      await load();
    } catch {
      toast("Network error while updating receipt", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteReceipt = async () => {
    if (!deleteReceipt) return;
    setDeletingReceipt(true);
    try {
      const res = await fetch(`/api/rewards/receipts/${deleteReceipt.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Failed to delete receipt", "error");
        return;
      }
      toast("Receipt deleted.", "success");
      setDeleteReceipt(null);
      await load();
    } catch {
      toast("Network error while deleting receipt", "error");
    } finally {
      setDeletingReceipt(false);
    }
  };

  const previewRedeemValue =
    Math.round(
      (Math.trunc(Number(redeemPoints) || 0) * data.settings.pointValueInRupees) *
        100
    ) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            My Rewards
          </h1>
          <p className="text-xs text-slate-500">
            Earn{" "}
            <strong>
              {Math.round(data.settings.pointsPerRupee * 100)} pt(s)
            </strong>{" "}
            per ₹100 spent • 1 pt = {formatINR(data.settings.pointValueInRupees)} • Min{" "}
            {data.settings.minPointsToRedeem} pts to redeem
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={
              !data.settings.isEnabled ||
              availablePoints < data.settings.minPointsToRedeem
            }
            onClick={() => {
              setRedeemPoints(String(data.settings.minPointsToRedeem));
              setRedeemNote("");
              setRedeemOpen(true);
            }}
          >
            <Gift className="w-4 h-4" />
            <span>Redeem Points</span>
          </Button>
          <Link href="/customer/rewards/upload">
            <Button variant="accent">
              <Upload className="w-4 h-4" />
              <span>Upload Purchase Receipt</span>
            </Button>
          </Link>
        </div>
      </div>

      {!data.settings.isEnabled && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800">
          Notice: The rewards program is currently paused. Your existing points balance remains safe.
        </div>
      )}

      {/* Recent Receipt Review Status Notifications */}
      {data.notifications.length > 0 && (
        <div className="space-y-2">
          {data.notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-3 ${
                n.status === "APPROVED"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}
            >
              {n.status === "APPROVED" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <div className="font-semibold">
                  Receipt #{n.billNumber} was {n.status}
                  {n.status === "APPROVED" &&
                    ` — +${n.pointsAwarded ?? 0} points credited!`}
                </div>
                {n.status === "REJECTED" && n.rejectionReason && (
                  <div className="mt-0.5">Reason: {n.rejectionReason}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Points Left (Available)</p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                {availablePoints} pts
              </p>
              <p className="text-[11px] text-emerald-700 font-medium">
                Value: {formatINR(pointRupees)}
                {lockedPoints > 0 ? ` • ${lockedPoints} pts reserved` : ""}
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
              <p className="text-xs text-slate-500">Points Used (Redeemed)</p>
              <p className="font-heading text-2xl font-bold text-slate-800 mt-1">
                {redeemedTotal} pts
              </p>
              <p className="text-[11px] text-slate-400">
                Value:{" "}
                {formatINR(
                  Math.round(
                    redeemedTotal * data.settings.pointValueInRupees * 100
                  ) / 100
                )}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Lifetime Earned Points</p>
              <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                {data.account.lifetimePoints} pts
              </p>
              <p className="text-[11px] text-slate-400">All-time rewards</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Expiring Within 30 Days</p>
              <p className="font-heading text-2xl font-bold text-amber-600 mt-1">
                {data.expiringSoon} pts
              </p>
              <p className="text-[11px] text-slate-400">
                {data.settings.expiryMonths > 0
                  ? `${data.settings.expiryMonths}-month validity`
                  : "Points do not expire"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              {data.expiringSoon > 0 ? (
                <AlertCircle className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* My Redemption Requests */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>
            My Redemption Requests ({(data.redemptions || []).length})
          </CardTitle>
          <div className="text-xs text-slate-600 flex items-center gap-3">
            <span>
              Used: <strong className="text-slate-900">{redeemedTotal} pts</strong>
            </span>
            <span>
              Left: <strong className="text-emerald-700">{availablePoints} pts</strong>
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {(data.redemptions || []).length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-400">
              No redemption requests yet. Once you have at least{" "}
              {data.settings.minPointsToRedeem} available points, click &quot;Redeem Points&quot;.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data.redemptions || []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(r.requestedAt).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-primary-900">
                      {r.points} pts
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700">
                      {formatINR(r.rupeeValue)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.status === "FULFILLED"
                            ? "success"
                            : r.status === "APPROVED"
                            ? "info"
                            : r.status === "PENDING"
                            ? "warning"
                            : "danger"
                        }
                      >
                        {r.status === "FULFILLED"
                          ? "FULFILLED (Points Used)"
                          : r.status === "APPROVED"
                          ? "APPROVED (Reserved)"
                          : r.status === "PENDING"
                          ? "PENDING (Reserved)"
                          : r.status === "REJECTED"
                          ? "REJECTED (Released)"
                          : "CANCELLED (Released)"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {r.adminNote || r.customerNote || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* My Receipts */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>My Receipts ({data.receipts.length})</CardTitle>
          <Link href="/customer/rewards/upload">
            <Button size="sm" variant="outline">
              <Upload className="w-3.5 h-3.5" /> Upload New
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {data.receipts.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-400">
              No receipts uploaded yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.receipts.map((r) => {
                  const locked = r.status === "APPROVED";
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {r.billNumber}
                        {(r.attemptCount ?? 1) > 1 && (
                          <div className="text-[10px] text-primary-700 font-sans">
                            Attempt #{r.attemptCount}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(r.purchaseDate).toLocaleDateString("en-IN")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(r.claimedAmount)}
                      </TableCell>
                      <TableCell>
                        {r.status === "APPROVED" ? (
                          <Badge variant="success">
                            Approved (+{r.pointsAwarded ?? 0} pts)
                          </Badge>
                        ) : r.status === "REJECTED" ? (
                          <div>
                            <Badge variant="danger">Rejected</Badge>
                            {r.rejectionReason && (
                              <div className="text-[11px] text-rose-700 mt-0.5">
                                {r.rejectionReason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <Badge variant="warning">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={r.imageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-primary-800 hover:underline mr-1"
                          >
                            View
                          </a>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={locked}
                            title={
                              locked
                                ? "Approved receipts cannot be edited once points are credited."
                                : r.status === "REJECTED"
                                ? "Edit & resubmit for review"
                                : "Edit or replace receipt image"
                            }
                            onClick={() => openEditReceipt(r)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{r.status === "REJECTED" ? "Resubmit" : "Edit"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={locked}
                            title={
                              locked
                                ? "Approved receipts cannot be deleted once points are credited."
                                : "Delete receipt"
                            }
                            onClick={() => setDeleteReceipt(r)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Points Ledger History */}
      <Card>
        <CardHeader>
          <CardTitle>Points History ({data.transactions.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No points earned or redeemed yet. Upload a store receipt or shop at POS to start earning!
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.transactions.map((tx) => {
                  const badgeVariant =
                    tx.type === "EARN"
                      ? "success"
                      : tx.type === "REDEEM"
                      ? "info"
                      : tx.type === "EXPIRE"
                      ? "danger"
                      : "warning";
                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        <Badge variant={badgeVariant}>{tx.type}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {tx.reason}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap">
                        {tx.expiresAt
                          ? new Date(tx.expiresAt).toLocaleDateString("en-IN")
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            tx.points >= 0 ? "text-emerald-700" : "text-rose-700"
                          }
                        >
                          {tx.points > 0 ? `+${tx.points}` : tx.points}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={redeemOpen}
        onClose={() => setRedeemOpen(false)}
        title="Redeem Reward Points"
      >
        <form onSubmit={handleSubmitRedeem} className="space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
            Available to redeem:{" "}
            <strong className="text-primary-900">{availablePoints} pts</strong>{" "}
            (Min: {data.settings.minPointsToRedeem} pts)
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Points to Redeem *
            </label>
            <Input
              type="number"
              required
              min={data.settings.minPointsToRedeem}
              max={availablePoints}
              value={redeemPoints}
              onChange={(e) => setRedeemPoints(e.target.value)}
            />
            {previewRedeemValue > 0 && (
              <p className="text-xs text-emerald-700 font-semibold mt-1">
                Discount value: {formatINR(previewRedeemValue)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Note for Store (optional)
            </label>
            <Input
              value={redeemNote}
              onChange={(e) => setRedeemNote(e.target.value)}
              placeholder="e.g. Apply on my next counter purchase"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRedeemOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submittingRedeem}>
              {submittingRedeem ? "Submitting..." : "Submit Request"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit / Re-upload Receipt Dialog */}
      <Dialog
        open={Boolean(editReceipt)}
        onClose={() => setEditReceipt(null)}
        title={
          editReceipt?.status === "REJECTED"
            ? "Resubmit Rejected Receipt"
            : "Edit / Replace Pending Receipt"
        }
      >
        <form onSubmit={handleSaveReceiptEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bill / Invoice Number *
            </label>
            <Input
              required
              value={editBillNumber}
              onChange={(e) => setEditBillNumber(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Date *
              </label>
              <Input
                required
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bill Amount (₹) *
              </label>
              <Input
                required
                type="number"
                min="1"
                step="0.01"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Replace Receipt File (optional, JPG/PNG/WEBP/PDF max 5 MB)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setEditFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Note (optional)
            </label>
            <Input
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="Optional note"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditReceipt(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Receipt Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteReceipt)}
        onClose={() => setDeleteReceipt(null)}
        title="Delete Receipt?"
      >
        {deleteReceipt && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Are you sure you want to delete receipt{" "}
              <strong>#{deleteReceipt.billNumber}</strong> (
              {formatINR(deleteReceipt.claimedAmount)})? This removes it from the
              admin review queue.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteReceipt(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={deletingReceipt}
                onClick={handleDeleteReceipt}
              >
                {deletingReceipt ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
