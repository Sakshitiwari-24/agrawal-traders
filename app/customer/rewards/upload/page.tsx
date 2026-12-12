"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Upload } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface ReceiptRow {
  id: string;
  billNumber: string;
  purchaseDate: string;
  claimedAmount: number;
  approvedAmount: number | null;
  pointsAwarded: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  imageUrl: string;
  fileMimeType: string;
  createdAt: string;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (
    file.type !== "image/jpeg" &&
    file.type !== "image/png" &&
    file.type !== "image/webp"
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxWidth = 1600;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const outType =
        file.type === "image/png"
          ? "image/png"
          : file.type === "image/webp"
          ? "image/webp"
          : "image/jpeg";
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          resolve(new File([blob], file.name, { type: outType }));
        },
        outType,
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export default function UploadReceiptPage() {
  const { toast } = useToast();
  const [receipts, setReceipts] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [billNumber, setBillNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [claimedAmount, setClaimedAmount] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rewards/receipts");
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setReceipts(data.receipts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    const allowed = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    const hasAllowedExt = /\.(jpe?g|png|webp|pdf)$/i.test(rawFile.name);
    if ((rawFile.type && !allowed.includes(rawFile.type)) || (!rawFile.type && !hasAllowedExt)) {
      const msg = "Only JPG, PNG, WEBP, or PDF files are allowed.";
      setError(msg);
      toast(msg, "error");
      e.target.value = "";
      return;
    }
    if (rawFile.size > 5 * 1024 * 1024) {
      const msg = "File must be 5 MB or smaller.";
      setError(msg);
      toast(msg, "error");
      e.target.value = "";
      return;
    }

    const processed = await compressImageIfNeeded(rawFile);
    if (processed.size > 5 * 1024 * 1024) {
      const msg = "Compressed file still exceeds 5 MB limit.";
      setError(msg);
      toast(msg, "error");
      e.target.value = "";
      return;
    }

    setSelectedFile(processed);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (processed.type !== "application/pdf" && !/\.pdf$/i.test(processed.name)) {
      setPreviewUrl(URL.createObjectURL(processed));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!selectedFile) {
      const msg = "Please select a receipt photo or PDF.";
      setError(msg);
      toast(msg, "error");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("billNumber", billNumber.trim());
      fd.append("purchaseDate", purchaseDate);
      fd.append("claimedAmount", claimedAmount);
      if (customerNote.trim()) fd.append("customerNote", customerNote.trim());

      const res = await fetch("/api/rewards/receipts", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || `Upload failed (HTTP ${res.status})`;
        setError(msg);
        toast(msg, "error");
        return;
      }

      const pts = Number(data.pointsAwarded ?? data.receipt?.pointsAwarded ?? 0);
      toast(
        pts > 0
          ? `Receipt uploaded! +${pts} reward point(s) added to your account.`
          : "Receipt submitted!",
        "success"
      );
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setBillNumber("");
      setClaimedAmount("");
      setCustomerNote("");
      await loadReceipts();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Network error while uploading receipt";
      setError(msg);
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (forbidden) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <h2 className="font-heading text-lg font-bold text-slate-900">
            Receipt Upload Not Available
          </h2>
          <p className="text-xs text-slate-500">
            Receipt upload for rewards is available only for Regular customer accounts.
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Upload Purchase Receipt
          </h1>
          <p className="text-xs text-slate-500">
            Upload your store bill (JPG, PNG, or PDF, max 5 MB) to earn reward points after verification.
          </p>
        </div>
        <Link href="/customer/rewards">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Rewards</span>
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Submit Bill Receipt</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Receipt Photo or PDF (Max 5 MB) *
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-900 file:font-semibold hover:file:bg-primary-100"
                />
              </div>

              {selectedFile && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span className="truncate font-medium">
                      {selectedFile.name}
                    </span>
                    <span>
                      {(selectedFile.size / 1024).toFixed(0)} KB
                    </span>
                  </div>
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt="Receipt preview"
                      className="w-full max-h-56 object-contain rounded-lg bg-white border border-slate-200"
                    />
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-700 py-3 justify-center bg-white rounded-lg border border-slate-200">
                      <FileText className="w-5 h-5 text-rose-600" />
                      <span>PDF document ready to upload</span>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bill / Invoice Number *
                </label>
                <Input
                  required
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  placeholder="e.g. AT-0124"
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
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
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
                    value={claimedAmount}
                    onChange={(e) => setClaimedAmount(e.target.value)}
                    placeholder="e.g. 4500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note (optional)
                </label>
                <Input
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="Optional note for store reviewer"
                />
              </div>

              <Button
                type="submit"
                variant="accent"
                className="w-full"
                disabled={submitting}
              >
                <Upload className="w-4 h-4" />
                <span>{submitting ? "Uploading..." : "Submit Receipt"}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Submitted Receipts ({receipts.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Loading receipts...
              </div>
            ) : receipts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                You have not uploaded any receipts yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bill #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Claimed</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">File</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {receipts.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono font-semibold text-xs">
                        {r.billNumber}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {new Date(r.purchaseDate).toLocaleDateString("en-IN")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(r.claimedAmount)}
                      </TableCell>
                      <TableCell>
                        {r.status === "PENDING" ? (
                          <Badge variant="warning">Pending Review</Badge>
                        ) : r.status === "APPROVED" ? (
                          <div className="space-y-0.5">
                            <Badge variant="success">
                              Approved (+{r.pointsAwarded ?? 0} pts)
                            </Badge>
                            {r.approvedAmount !== null && (
                              <div className="text-[11px] text-slate-500">
                                Approved: {formatINR(r.approvedAmount)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <Badge variant="danger">Rejected</Badge>
                            {r.rejectionReason && (
                              <div className="text-[11px] text-rose-700">
                                {r.rejectionReason}
                              </div>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <a
                          href={r.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-primary-800 hover:underline"
                        >
                          View
                        </a>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
