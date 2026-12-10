"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  IndianRupee,
  SlidersHorizontal,
  Upload,
  ZoomIn,
  ZoomOut,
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

interface CustomerProfileData {
  customer: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    address: string | null;
    gstin: string | null;
    category: "REGULAR" | "OTHER" | "DEALER";
    dealerDiscountPercent: number;
    creditLimit: number | null;
    udhaarBalance: number;
    user?: { id: string; email: string } | null;
    rewardAccount?: { pointsBalance: number; lifetimePoints: number } | null;
    sales: {
      id: string;
      invoiceNumber: string;
      grandTotal: number;
      paidAmount: number;
      paymentMode: string;
      status: string;
      pointsRedeemed: number;
      pointsEarned: number;
      createdAt: string;
    }[];
    purchaseReceipts: {
      id: string;
      billNumber: string;
      purchaseDate: string;
      claimedAmount: number;
      approvedAmount: number | null;
      pointsAwarded: number | null;
      status: "PENDING" | "APPROVED" | "REJECTED";
      rejectionReason: string | null;
      uploadedByRole: string;
      imageUrl: string;
      fileMimeType: string;
    }[];
    rewardTransactions: {
      id: string;
      type: "EARN" | "REDEEM" | "ADJUST" | "EXPIRE";
      points: number;
      reason: string;
      expiresAt: string | null;
      createdByName: string | null;
      createdAt: string;
    }[];
  };
  expiringSoon: number;
}

export default function CustomerProfilePage() {
  const { toast } = useToast();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [data, setData] = useState<CustomerProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  // Manual points adjustment
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjPoints, setAdjPoints] = useState("50");
  const [adjReason, setAdjReason] = useState("");
  const [adjSaving, setAdjSaving] = useState(false);

  // Admin receipt upload on behalf
  const [upOpen, setUpOpen] = useState(false);
  const [upFile, setUpFile] = useState<File | null>(null);
  const [upBillNo, setUpBillNo] = useState("");
  const [upDate, setUpDate] = useState(new Date().toISOString().slice(0, 10));
  const [upAmount, setUpAmount] = useState("");
  const [upSaving, setUpSaving] = useState(false);

  // Receipt image preview
  const [viewerReceipt, setViewerReceipt] = useState<{
    billNumber: string;
    imageUrl: string;
    fileMimeType: string;
  } | null>(null);
  const [zoom, setZoom] = useState(1);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${id}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjSaving(true);
    try {
      const res = await fetch("/api/rewards/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: id,
          points: Number(adjPoints),
          reason: adjReason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Failed to adjust points", "error");
        return;
      }
      toast("Points ledger updated!", "success");
      setAdjOpen(false);
      setAdjReason("");
      await load();
    } finally {
      setAdjSaving(false);
    }
  };

  const handleAdminUploadReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upFile) {
      toast("Select a JPG/PNG/PDF receipt first", "error");
      return;
    }
    setUpSaving(true);
    try {
      const fd = new FormData();
      fd.append("customerId", id);
      fd.append("file", upFile);
      fd.append("billNumber", upBillNo.trim());
      fd.append("purchaseDate", upDate);
      fd.append("claimedAmount", upAmount);

      const res = await fetch("/api/rewards/receipts", {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(json.error || "Failed to upload receipt", "error");
        return;
      }
      toast("Receipt uploaded to Review Queue!", "success");
      setUpOpen(false);
      setUpFile(null);
      setUpBillNo("");
      setUpAmount("");
      await load();
    } finally {
      setUpSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading customer profile...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 text-center text-sm text-rose-600">
        Customer not found.
      </div>
    );
  }

  const c = data.customer;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/customers">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Customers</span>
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-2xl font-bold text-slate-900">
                {c.name}
              </h1>
              <Badge
                variant={
                  c.category === "REGULAR"
                    ? "success"
                    : c.category === "DEALER"
                    ? "info"
                    : "default"
                }
              >
                {c.category}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {c.phone} {c.email ? `• ${c.email}` : ""}{" "}
              {c.address ? `• ${c.address}` : ""}
              {c.gstin ? ` • GSTIN: ${c.gstin}` : ""}
            </p>
          </div>
        </div>

        {c.category === "REGULAR" && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setUpOpen(true)}>
              <Upload className="w-4 h-4" />
              <span>Upload Receipt</span>
            </Button>
            <Button variant="accent" onClick={() => setAdjOpen(true)}>
              <SlidersHorizontal className="w-4 h-4" />
              <span>Adjust Points</span>
            </Button>
          </div>
        )}
      </div>

      {/* Category-specific summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Udhaar Balance</p>
              <p className="font-heading text-2xl font-bold text-rose-700 mt-1">
                {formatINR(c.udhaarBalance)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {c.category === "REGULAR" ? (
          <>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Reward Balance</p>
                  <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                    {c.rewardAccount?.pointsBalance ?? 0} pts
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Lifetime: {c.rewardAccount?.lifetimePoints ?? 0} pts
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Expiring Within 30d</p>
                <p className="font-heading text-2xl font-bold text-amber-600 mt-1">
                  {data.expiringSoon} pts
                </p>
                <p className="text-[11px] text-slate-400">
                  {c.user ? `Portal login: ${c.user.email}` : "No portal login"}
                </p>
              </CardContent>
            </Card>
          </>
        ) : c.category === "DEALER" ? (
          <>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Dealer Trade Discount</p>
                <p className="font-heading text-2xl font-bold text-blue-800 mt-1">
                  {c.dealerDiscountPercent}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Auto-applied on POS &amp; quotations
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Credit Limit</p>
                <p className="font-heading text-2xl font-bold text-slate-900 mt-1">
                  {c.creditLimit !== null ? formatINR(c.creditLimit) : "Unlimited"}
                </p>
                <p className="text-[11px] text-slate-400">
                  Dealer accounts do not earn reward points
                </p>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card className="sm:col-span-2">
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Account Type</p>
              <p className="font-heading text-lg font-bold text-slate-900 mt-1">
                Standard Customer (OTHER)
              </p>
              <p className="text-xs text-slate-500">
                Change category to REGULAR in Customers list to enable loyalty rewards and receipt uploads.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* REGULAR: Receipts & Reward Ledger */}
      {c.category === "REGULAR" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                Uploaded Receipts ({c.purchaseReceipts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {c.purchaseReceipts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No receipts uploaded yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill #</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">File</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.purchaseReceipts.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold">
                            {r.billNumber}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(r.purchaseDate).toLocaleDateString("en-IN")} • by{" "}
                            {r.uploadedByRole}
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold">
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
                              ` (+${r.pointsAwarded ?? 0})`}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setViewerReceipt(r);
                              setZoom(1);
                            }}
                          >
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                Rewards Ledger ({c.rewardTransactions.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {c.rewardTransactions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No reward transactions recorded yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="text-right">Points</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.rewardTransactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString("en-IN")}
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
                          {tx.reason}
                        </TableCell>
                        <TableCell className="text-right font-bold">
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
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Purchase / Billing History */}
      <Card>
        <CardHeader>
          <CardTitle>Billing History ({c.sales.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {c.sales.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No invoices recorded for this customer yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Grand Total</TableHead>
                  <TableHead className="text-right">Rewards</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.sales.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono font-semibold text-xs">
                      {s.invoiceNumber}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(s.createdAt).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell className="text-xs">{s.paymentMode}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          s.status === "PAID"
                            ? "success"
                            : s.status === "VOID"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {s.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(s.grandTotal)}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {s.pointsEarned > 0 && (
                        <span className="text-emerald-700">
                          +{s.pointsEarned}
                        </span>
                      )}
                      {s.pointsRedeemed > 0 && (
                        <span className="text-amber-700 ml-1">
                          (-{s.pointsRedeemed})
                        </span>
                      )}
                      {s.pointsEarned === 0 && s.pointsRedeemed === 0 && "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Manual Points Adjust Dialog */}
      <Dialog
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title={`Adjust Points — ${c.name}`}
      >
        <form onSubmit={handleAdjustPoints} className="space-y-3">
          <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
            Current Balance:{" "}
            <strong>{c.rewardAccount?.pointsBalance ?? 0} pts</strong>. Enter positive points to add or negative points to deduct.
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
              placeholder="e.g. Goodwill bonus / Correction for offline bill"
            />
          </div>
          <Button type="submit" disabled={adjSaving} className="w-full">
            {adjSaving ? "Posting..." : "Post Ledger Adjustment"}
          </Button>
        </form>
      </Dialog>

      {/* Admin Upload Receipt Dialog */}
      <Dialog
        open={upOpen}
        onClose={() => setUpOpen(false)}
        title={`Upload Receipt for ${c.name}`}
      >
        <form onSubmit={handleAdminUploadReceipt} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Receipt Image or PDF (Max 5 MB) *
            </label>
            <input
              type="file"
              required
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => setUpFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600"
            />
          </div>
          <Input
            required
            placeholder="Bill Number *"
            value={upBillNo}
            onChange={(e) => setUpBillNo(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              required
              type="date"
              value={upDate}
              onChange={(e) => setUpDate(e.target.value)}
            />
            <Input
              required
              type="number"
              min="1"
              step="0.01"
              placeholder="Amount ₹ *"
              value={upAmount}
              onChange={(e) => setUpAmount(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={upSaving} className="w-full">
            {upSaving ? "Uploading..." : "Upload to Review Queue"}
          </Button>
        </form>
      </Dialog>

      {/* Receipt Image Zoom Modal */}
      <Dialog
        open={Boolean(viewerReceipt)}
        onClose={() => setViewerReceipt(null)}
        title={`Receipt #${viewerReceipt?.billNumber ?? ""}`}
        maxWidth="max-w-3xl"
      >
        {viewerReceipt && (
          <div className="space-y-3">
            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs font-mono">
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
            <div className="max-h-[65vh] overflow-auto rounded-lg border border-slate-200 bg-slate-100 p-2 flex justify-center">
              {viewerReceipt.fileMimeType === "application/pdf" ? (
                <iframe
                  src={viewerReceipt.imageUrl}
                  title="Receipt PDF"
                  className="w-full h-[60vh] bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={viewerReceipt.imageUrl}
                  alt={`Receipt ${viewerReceipt.billNumber}`}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "top center",
                  }}
                  className="transition-transform max-w-full"
                />
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
