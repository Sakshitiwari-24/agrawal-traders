"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  GitBranch,
  MessageCircle,
  Pencil,
  Printer,
  QrCode,
  Send,
  ShoppingCart,
  XCircle,
} from "lucide-react";
import {
  ConvertToBillDialog,
  type ConvertibleQuotation,
} from "@/components/admin/ConvertToBillDialog";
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
  buildQuotationWhatsAppUrl,
  calculateQuotationTotals,
  formatQuotationCode,
} from "@/lib/quotation";
import { amountInWordsINR, formatINR } from "@/lib/utils";

interface DetailItem {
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
  lineTotal: number;
  billedQty: number;
  currentStock?: number;
  product?: { sku: string; hsnCode: string };
}

interface QuotationDetail {
  id: string;
  quotationNumber: string;
  parentQuotationId: string | null;
  revisionNo: number;
  isSuperseded: boolean;
  requestGroupId: string | null;
  brand: string | null;
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
  customerGstin: string | null;
  date: string;
  validUntil: string;
  followUpDate: string | null;
  status: string;
  subtotal: number;
  discountTotal: number;
  gstTotal: number;
  transportCharges: number;
  otherCharges: number;
  roundOff: number;
  grandTotal: number;
  notes: string | null;
  terms: string | null;
  items: DetailItem[];
  sales: {
    id: string;
    invoiceNumber: string;
    grandTotal: number;
    status: string;
    createdAt: string;
  }[];
}

interface ShopSettingsFull {
  shopName: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  bankDetails: string;
  upiId: string | null;
}

export default function QuotationDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const id = params?.id ?? "";

  const [quotation, setQuotation] = useState<QuotationDetail | null>(null);
  const [effectiveStatus, setEffectiveStatus] = useState("DRAFT");
  const [revisions, setRevisions] = useState<
    {
      id: string;
      quotationNumber: string;
      revisionNo: number;
      isSuperseded: boolean;
      status: string;
      grandTotal: number;
      createdAt: string;
    }[]
  >([]);
  const [groupQuotations, setGroupQuotations] = useState<
    {
      id: string;
      quotationNumber: string;
      revisionNo: number;
      brand: string | null;
      status: string;
      validUntil: string;
      grandTotal: number;
    }[]
  >([]);
  const [settings, setSettings] = useState<ShopSettingsFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [convertTarget, setConvertTarget] =
    useState<ConvertibleQuotation | null>(null);

  // Duplicate for another customer dialog
  const [dupOpen, setDupOpen] = useState(false);
  const [customers, setCustomers] = useState<
    { id: string; name: string; phone: string }[]
  >([]);
  const [dupCustomerId, setDupCustomerId] = useState("");
  const [dupCustomerName, setDupCustomerName] = useState("");
  const [dupCustomerPhone, setDupCustomerPhone] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [qRes, cRes] = await Promise.all([
        fetch(`/api/quotations/${id}`),
        fetch("/api/customers"),
      ]);
      if (qRes.ok) {
        const data = await qRes.json();
        setQuotation(data.quotation ?? null);
        setEffectiveStatus(data.effectiveStatus ?? "DRAFT");
        setRevisions(data.revisions ?? []);
        setGroupQuotations(data.groupQuotations ?? []);
        setSettings(data.settings ?? null);
      }
      if (cRes.ok) {
        const cJson = await cRes.json();
        setCustomers(cJson.customers ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loading && quotation && searchParams.get("print") === "1") {
      const timer = setTimeout(() => window.print(), 400);
      return () => clearTimeout(timer);
    }
  }, [loading, quotation, searchParams]);

  const totals = useMemo(() => {
    if (!quotation) return null;
    return calculateQuotationTotals(
      quotation.items,
      quotation.transportCharges,
      quotation.otherCharges
    );
  }, [quotation]);

  const handleStatus = async (status: string) => {
    if (!quotation) return;
    const res = await fetch(`/api/quotations/${quotation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "status", status }),
    });
    if (res.ok) {
      toast(`Quotation marked ${status}`, "success");
      load();
    } else {
      toast("Failed to update status", "error");
    }
  };

  const handleRevise = async () => {
    if (!quotation) return;
    const res = await fetch(`/api/quotations/${quotation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revise" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.quotation) {
      toast(`Created revision ${data.quotation.quotationNumber}`, "success");
      router.push(`/admin/quotations/${data.quotation.id}/edit`);
    } else {
      toast(data.error || "Failed to revise quotation", "error");
    }
  };

  const handleDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotation) return;
    const res = await fetch(`/api/quotations/${quotation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "duplicate",
        customerId: dupCustomerId || null,
        customerName:
          dupCustomerName.trim() ||
          (dupCustomerId ? undefined : quotation.customerName),
        customerPhone: dupCustomerPhone.trim() || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.quotation) {
      setDupOpen(false);
      toast(`Duplicated as ${data.quotation.quotationNumber}`, "success");
      router.push(`/admin/quotations/${data.quotation.id}/edit`);
    } else {
      toast(data.error || "Failed to duplicate quotation", "error");
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading quotation...
      </div>
    );
  }

  if (!quotation || !totals) {
    return (
      <div className="p-8 text-center text-sm text-rose-600">
        Quotation not found.
      </div>
    );
  }

  const displayNumber = formatQuotationCode(
    quotation.quotationNumber,
    quotation.revisionNo
  );
  const shopName = settings?.shopName || "Agrawal Traders";
  const canBill =
    !quotation.isSuperseded &&
    effectiveStatus !== "REJECTED" &&
    quotation.items.some((i) => i.billedQty < i.quantity);

  return (
    <div className="space-y-5">
      {/* Top Action Bar (hidden on print) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/admin/quotations">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>All Quotations</span>
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-xl font-bold text-slate-900">
                {displayNumber}
              </h1>
              <Badge
                variant={
                  effectiveStatus === "ACCEPTED"
                    ? "success"
                    : effectiveStatus === "SENT"
                    ? "info"
                    : effectiveStatus === "PARTIALLY_BILLED"
                    ? "warning"
                    : effectiveStatus === "REJECTED" ||
                      effectiveStatus === "EXPIRED"
                    ? "danger"
                    : "default"
                }
              >
                {effectiveStatus}
              </Badge>
              {quotation.isSuperseded && (
                <Badge variant="default">Superseded</Badge>
              )}
              {quotation.brand && (
                <Badge variant="info">{quotation.brand}</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Status Timeline: DRAFT → SENT → PARTIALLY_BILLED / ACCEPTED
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {quotation.status === "DRAFT" && !quotation.isSuperseded && (
            <Link href={`/admin/quotations/${quotation.id}/edit`}>
              <Button variant="outline" size="sm">
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </Button>
            </Link>
          )}
          {!quotation.isSuperseded && quotation.status === "DRAFT" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleStatus("SENT")}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Mark Sent</span>
            </Button>
          )}
          {!quotation.isSuperseded &&
            effectiveStatus !== "ACCEPTED" &&
            effectiveStatus !== "REJECTED" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-emerald-700"
                  onClick={() => handleStatus("ACCEPTED")}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Accept</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-600"
                  onClick={() => handleStatus("REJECTED")}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </Button>
              </>
            )}
          <Button variant="outline" size="sm" onClick={handleRevise}>
            <GitBranch className="w-3.5 h-3.5" />
            <span>Revise</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDupCustomerId(quotation.customerId ?? "");
              setDupCustomerName(quotation.customerName);
              setDupCustomerPhone(quotation.customerPhone ?? "");
              setDupOpen(true);
            }}
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </Button>
          <a
            href={buildQuotationWhatsAppUrl(quotation, shopName)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              variant="outline"
              size="sm"
              className="text-emerald-700 border-emerald-300"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </Button>
          </a>
          {groupQuotations.length > 1 && (
            <a
              href={buildQuotationWhatsAppUrl(
                quotation,
                shopName,
                groupQuotations
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                variant="outline"
                size="sm"
                className="text-emerald-700 border-emerald-300"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share All ({groupQuotations.length})</span>
              </Button>
            </a>
          )}
          {canBill && (
            <Button
              variant="accent"
              size="sm"
              onClick={() => setConvertTarget(quotation)}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Convert to Bill</span>
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </Button>
        </div>
      </div>

      {/* Printable Quotation Document */}
      <Card className="print:border-none print:shadow-none">
        <CardContent className="p-6 sm:p-8 space-y-6 text-xs">
          {/* Header with Logo & Shop GSTIN */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              {settings?.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.logoUrl}
                  alt={shopName}
                  className="w-16 h-16 rounded-lg object-contain border border-slate-200 p-1 bg-white shrink-0"
                />
              )}
              <div>
                <h2 className="font-heading text-xl font-bold text-primary-900">
                  {shopName}
                </h2>
                <p className="text-slate-600">{settings?.address}</p>
                <p className="text-slate-600">
                  Ph: {settings?.phone}
                  {settings?.email ? ` • Email: ${settings.email}` : ""}
                </p>
                {settings?.gstin && (
                  <p className="font-semibold text-slate-800">
                    GSTIN: {settings.gstin}
                  </p>
                )}
              </div>
            </div>

            <div className="sm:text-right space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-wider text-accent-600">
                Quotation / Estimate
              </div>
              <div className="font-heading text-lg font-bold text-slate-900">
                {displayNumber}
              </div>
              <div className="text-slate-600">
                Date: {new Date(quotation.date).toLocaleDateString("en-IN")}
              </div>
              <div className="text-slate-600 font-semibold">
                Valid Until:{" "}
                {new Date(quotation.validUntil).toLocaleDateString("en-IN")}
              </div>
              {quotation.brand && (
                <div className="text-primary-800 font-semibold">
                  Brand: {quotation.brand}
                </div>
              )}
            </div>
          </div>

          {/* Customer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">
                Quotation To
              </div>
              <div className="font-bold text-sm text-slate-900 mt-0.5">
                {quotation.customerName}
              </div>
              {quotation.customerPhone && (
                <div className="text-slate-600">
                  Phone: {quotation.customerPhone}
                </div>
              )}
              {quotation.customerAddress && (
                <div className="text-slate-600">
                  Address: {quotation.customerAddress}
                </div>
              )}
              {quotation.customerGstin && (
                <div className="text-slate-700 font-semibold">
                  GSTIN: {quotation.customerGstin}
                </div>
              )}
            </div>
            {quotation.notes && (
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  Notes / Reference
                </div>
                <p className="text-slate-700 mt-0.5">{quotation.notes}</p>
              </div>
            )}
          </div>

          {/* Items Grouped By Brand (Purchase Price & Margin NEVER Shown) */}
          <div className="space-y-4">
            {totals.brandGroups.map((grp) => (
              <div
                key={grp.brand}
                className="border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="bg-primary-900/5 px-4 py-2 flex items-center justify-between border-b border-slate-200">
                  <span className="font-heading font-bold text-primary-900">
                    {grp.brand}
                  </span>
                  <span className="font-semibold text-primary-900">
                    Section Subtotal: {formatINR(grp.total)}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="p-2 text-left">#</th>
                      <th className="p-2 text-left">Item Description</th>
                      <th className="p-2 text-right">Qty</th>
                      <th className="p-2 text-right">Rate</th>
                      <th className="p-2 text-right">Disc %</th>
                      <th className="p-2 text-right">GST %</th>
                      <th className="p-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {grp.items.map(({ item, calc }, idx) => (
                      <tr key={item.id}>
                        <td className="p-2 text-slate-400">{idx + 1}</td>
                        <td className="p-2">
                          <div className="font-semibold text-slate-900">
                            {item.description}
                          </div>
                          {item.variant && (
                            <div className="text-[11px] text-slate-500">
                              Variant/SKU: {item.variant}
                              {item.product?.hsnCode
                                ? ` • HSN: ${item.product.hsnCode}`
                                : ""}
                            </div>
                          )}
                          {item.billedQty > 0 && (
                            <div className="text-[10px] text-emerald-700 font-semibold print:hidden">
                              Billed: {item.billedQty} / {item.quantity}{" "}
                              {item.unit}
                            </div>
                          )}
                        </td>
                        <td className="p-2 text-right whitespace-nowrap">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="p-2 text-right whitespace-nowrap">
                          {formatINR(item.rate)}
                        </td>
                        <td className="p-2 text-right">
                          {item.discountPercent > 0
                            ? `${item.discountPercent}%`
                            : "—"}
                        </td>
                        <td className="p-2 text-right">{item.gstPercent}%</td>
                        <td className="p-2 text-right font-semibold whitespace-nowrap">
                          {formatINR(calc.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          {/* Totals, GST Breakup, Bank/UPI & Signature */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2 border-t border-slate-200">
            <div className="md:col-span-7 space-y-4">
              {settings?.bankDetails && (
                <div>
                  <div className="font-bold text-slate-800 mb-1">
                    Bank Details
                  </div>
                  <p className="text-slate-600">{settings.bankDetails}</p>
                </div>
              )}

              {settings?.upiId && quotation.grandTotal > 0 && (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(
                      `upi://pay?pa=${settings.upiId}&pn=${shopName}&am=${quotation.grandTotal.toFixed(
                        2
                      )}&cu=INR&tn=${displayNumber}`
                    )}`}
                    alt="UPI QR"
                    width={96}
                    height={96}
                    className="rounded border border-slate-200 p-1 bg-white"
                  />
                  <div>
                    <div className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <QrCode className="w-3.5 h-3.5 text-primary-700" />
                      <span>UPI ID</span>
                    </div>
                    <div className="font-mono text-slate-600">
                      {settings.upiId}
                    </div>
                  </div>
                </div>
              )}

              {quotation.terms && (
                <div>
                  <div className="font-bold text-slate-800 mb-1">
                    Terms &amp; Conditions
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-slate-600 text-[11px] leading-relaxed">
                    {quotation.terms}
                  </pre>
                </div>
              )}
            </div>

            <div className="md:col-span-5 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <strong>{formatINR(quotation.subtotal)}</strong>
                </div>
                {quotation.discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount:</span>
                    <strong>-{formatINR(quotation.discountTotal)}</strong>
                  </div>
                )}
                {totals.gstBreakup.map((s) => (
                  <div
                    key={s.gstPercent}
                    className="flex justify-between text-[11px] text-slate-600"
                  >
                    <span>
                      GST {s.gstPercent}% (CGST {formatINR(s.cgst)} + SGST{" "}
                      {formatINR(s.sgst)}):
                    </span>
                    <span>{formatINR(s.totalGst)}</span>
                  </div>
                ))}
                {quotation.transportCharges > 0 && (
                  <div className="flex justify-between">
                    <span>Transport Charges:</span>
                    <span>{formatINR(quotation.transportCharges)}</span>
                  </div>
                )}
                {quotation.otherCharges > 0 && (
                  <div className="flex justify-between">
                    <span>Other Charges:</span>
                    <span>{formatINR(quotation.otherCharges)}</span>
                  </div>
                )}
                {Math.abs(quotation.roundOff) > 0 && (
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Round Off:</span>
                    <span>
                      {quotation.roundOff >= 0 ? "+" : ""}
                      {quotation.roundOff.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-primary-900 border-t border-slate-200 pt-2">
                  <span>Grand Total:</span>
                  <span>{formatINR(quotation.grandTotal)}</span>
                </div>
                <div className="text-[11px] italic text-slate-600 text-right">
                  {amountInWordsINR(quotation.grandTotal)}
                </div>
              </div>

              <div className="pt-8 text-right">
                <div className="inline-block border-t border-slate-400 pt-1 px-6 text-slate-700 font-semibold">
                  Authorized Signatory ({shopName})
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Related Quotations, Revisions & Linked Bills (hidden on print) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 print:hidden">
        <Card>
          <CardHeader>
            <CardTitle>Revision History ({revisions.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {revisions.map((r) => (
              <Link
                key={r.id}
                href={`/admin/quotations/${r.id}`}
                className={`block p-2.5 rounded-lg border ${
                  r.id === quotation.id
                    ? "border-primary-600 bg-primary-50/50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-primary-900">
                    {formatQuotationCode(r.quotationNumber, r.revisionNo)}
                  </span>
                  <span className="font-bold">{formatINR(r.grandTotal)}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <Badge variant={r.isSuperseded ? "default" : "info"}>
                    {r.isSuperseded ? "Superseded" : r.status}
                  </Badge>
                  <span className="text-slate-400">
                    {new Date(r.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              Split Group Quotations ({groupQuotations.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {groupQuotations.length === 0 ? (
              <p className="text-slate-400">Not part of a brand-split group.</p>
            ) : (
              groupQuotations.map((g) => (
                <Link
                  key={g.id}
                  href={`/admin/quotations/${g.id}`}
                  className={`block p-2.5 rounded-lg border ${
                    g.id === quotation.id
                      ? "border-primary-600 bg-primary-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-primary-900">
                      {formatQuotationCode(g.quotationNumber, g.revisionNo)} (
                      {g.brand || "General"})
                    </span>
                    <span className="font-bold">{formatINR(g.grandTotal)}</span>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Linked Bills ({quotation.sales.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {quotation.sales.length === 0 ? (
              <p className="text-slate-400">No invoices converted yet.</p>
            ) : (
              quotation.sales.map((s) => (
                <Link
                  key={s.id}
                  href="/admin/billing/history"
                  className="block p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-primary-900">
                      {s.invoiceNumber}
                    </span>
                    <span className="font-bold">{formatINR(s.grandTotal)}</span>
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    {s.status} •{" "}
                    {new Date(s.createdAt).toLocaleDateString("en-IN")}
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ConvertToBillDialog
        quotation={convertTarget}
        onClose={() => setConvertTarget(null)}
      />

      {/* Duplicate for Another Customer Dialog */}
      <Dialog
        open={dupOpen}
        onClose={() => setDupOpen(false)}
        title={`Duplicate ${displayNumber} for Customer`}
      >
        <form onSubmit={handleDuplicate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Select Customer
            </label>
            <Select
              value={dupCustomerId}
              onChange={(e) => {
                setDupCustomerId(e.target.value);
                const c = customers.find((x) => x.id === e.target.value);
                if (c) {
                  setDupCustomerName(c.name);
                  setDupCustomerPhone(c.phone);
                }
              }}
            >
              <option value="">Walk-in / Custom Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Customer Name *
            </label>
            <Input
              required
              value={dupCustomerName}
              onChange={(e) => setDupCustomerName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <Input
              value={dupCustomerPhone}
              onChange={(e) => setDupCustomerPhone(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full">
            Create Duplicate Draft
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
