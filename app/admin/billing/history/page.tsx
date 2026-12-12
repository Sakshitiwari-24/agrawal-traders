"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  Download,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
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
import { toCsvCell } from "@/lib/csv";
import { formatINR } from "@/lib/utils";

interface InvoiceItemRow {
  id: string;
  productId: string;
  productName: string;
  hsnCode?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discount?: number;
  gstPercent?: number;
  gstAmount?: number;
  lineTotal: number;
}

interface InvoiceRow extends InvoiceReceiptData {
  id: string;
  customerId?: string | null;
  source?: string;
  sourceQuotationId?: string | null;
  quotationId?: string | null;
  quotation?: { id: string; quotationNumber: string } | null;
  notes?: string | null;
  voidReason: string | null;
  deletedAt?: string | null;
  deleteReason?: string | null;
  items: InvoiceItemRow[];
}

interface ProductOpt {
  id: string;
  name: string;
  sku: string;
  unit: string;
  sellingPrice: number;
  gstPercent: number;
  stockQty: number;
}

interface CustomerOpt {
  id: string;
  name: string;
  phone: string | null;
}

interface SaleFormLine {
  productId: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstPercent: number;
}

const STATUS_FILTERS = ["ALL", "PAID", "PARTIAL", "UNPAID", "VOID"] as const;
const SOURCE_FILTERS = ["ALL", "POS", "BILLING", "QUOTATION", "HISTORY"] as const;

export default function BillingHistoryPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const { toast } = useToast();

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [totals, setTotals] = useState({
    subtotal: 0,
    gstAmount: 0,
    grandTotal: 0,
    paidAmount: 0,
  });
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [settings, setSettings] = useState<ShopSettingsInfo | null>(null);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);

  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [loading, setLoading] = useState(true);

  // Add / Edit Sale modal state
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<InvoiceRow | null>(null);
  const [formCustomerId, setFormCustomerId] = useState("");
  const [formPaymentMode, setFormPaymentMode] = useState("CASH");
  const [formPaidAmount, setFormPaidAmount] = useState("");
  const [formDiscount, setFormDiscount] = useState("0");
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formNotes, setFormNotes] = useState("");
  const [formItems, setFormItems] = useState<SaleFormLine[]>([]);
  const [pickerProductId, setPickerProductId] = useState("");
  const [savingSale, setSavingSale] = useState(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<InvoiceRow | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  const loadMeta = useCallback(async () => {
    const [setRes, prodRes, custRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/products"),
      fetch("/api/customers"),
    ]);
    if (setRes.ok) {
      const s = await setRes.json();
      setSettings(s.settings ?? null);
    }
    if (prodRes.ok) {
      const p = await prodRes.json();
      const list: ProductOpt[] = p.products ?? [];
      setProducts(list);
      if (list[0]) setPickerProductId((prev) => prev || list[0].id);
    }
    if (custRes.ok) {
      const c = await custRes.json();
      setCustomers(c.customers ?? []);
    }
  }, []);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (sourceFilter !== "ALL") params.set("source", sourceFilter);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (isAdmin && includeDeleted) params.set("includeDeleted", "true");

      const res = await fetch(`/api/invoices?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setInvoices(data.invoices ?? []);
        setTotalCount(data.totalCount ?? 0);
        if (data.totals) setTotals(data.totals);
      }
    } finally {
      setLoading(false);
    }
  }, [page, query, statusFilter, sourceFilter, from, to, isAdmin, includeDeleted]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadInvoices();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadInvoices]);

  const openAddSale = () => {
    setEditingSale(null);
    setFormCustomerId("");
    setFormPaymentMode("CASH");
    setFormPaidAmount("");
    setFormDiscount("0");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormNotes("");
    setFormItems([]);
    setSaleModalOpen(true);
  };

  const openEditSale = (inv: InvoiceRow) => {
    setEditingSale(inv);
    setFormCustomerId(inv.customerId ?? "");
    setFormPaymentMode(inv.paymentMode);
    setFormPaidAmount(String(inv.paidAmount));
    setFormDiscount(String(inv.discountAmount ?? 0));
    setFormDate(inv.createdAt.slice(0, 10));
    setFormNotes(inv.notes ?? "");
    setFormItems(
      inv.items.map((it) => ({
        productId: it.productId,
        name: it.productName,
        unit: it.unit,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discount: it.discount ?? 0,
        gstPercent: it.gstPercent ?? 18,
      }))
    );
    setSaleModalOpen(true);
  };

  const addPickerLine = () => {
    const prod = products.find((p) => p.id === pickerProductId);
    if (!prod) return;
    setFormItems((prev) => {
      const existing = prev.find((l) => l.productId === prod.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === prod.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          unit: prod.unit,
          quantity: 1,
          unitPrice: prod.sellingPrice,
          discount: 0,
          gstPercent: prod.gstPercent,
        },
      ];
    });
  };

  const formTotals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of formItems) {
      const base = Math.max(0, l.unitPrice * l.quantity - l.discount);
      subtotal += base;
      tax += base * (l.gstPercent / 100);
    }
    const disc = Math.max(0, Number(formDiscount) || 0);
    const grand = Math.max(0, Math.round((subtotal + tax - disc) * 100) / 100);
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      tax: Math.round(tax * 100) / 100,
      grand,
    };
  }, [formItems, formDiscount]);

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formItems.length === 0) {
      toast("Add at least one product line.", "error");
      return;
    }
    setSavingSale(true);
    try {
      const url = editingSale
        ? `/api/invoices/${editingSale.id}`
        : "/api/invoices";
      const method = editingSale ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingSale ? {} : { source: "HISTORY" }),
          customerId: formCustomerId || null,
          paymentMode: formPaymentMode,
          discountAmount: Number(formDiscount) || 0,
          paidAmount:
            formPaidAmount === "" ? undefined : Number(formPaidAmount),
          createdAt: formDate,
          notes: formNotes.trim() || null,
          items: formItems.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discount: l.discount,
            gstPercent: l.gstPercent,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to save sale", "error");
        return;
      }
      toast(
        editingSale
          ? `Updated invoice ${data.invoice.invoiceNumber}`
          : `Created invoice ${data.invoice.invoiceNumber}`,
        "success"
      );
      setSaleModalOpen(false);
      await Promise.all([loadInvoices(), loadMeta()]);
    } finally {
      setSavingSale(false);
    }
  };

  const handleVoid = async (id: string, no: string) => {
    const reason = prompt(`Enter reason to void/return ${no}:`);
    if (!reason) return;
    const res = await fetch("/api/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reason }),
    });
    if (res.ok) {
      toast(`Invoice ${no} voided & stock restored`, "info");
      loadInvoices();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error || "Only Admin can void invoices", "error");
    }
  };

  const handleSoftDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/invoices/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to delete invoice", "error");
        return;
      }
      toast(
        `Invoice ${deleteTarget.invoiceNumber} deleted & stock restored.`,
        "info"
      );
      setDeleteTarget(null);
      setDeleteReason("");
      await Promise.all([loadInvoices(), loadMeta()]);
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (inv: InvoiceRow) => {
    const res = await fetch(`/api/invoices/${inv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(data.error || "Failed to restore invoice", "error");
      return;
    }
    toast(`Restored invoice ${inv.invoiceNumber}!`, "success");
    await Promise.all([loadInvoices(), loadMeta()]);
  };

  const handleExportCsv = () => {
    const header =
      "InvoiceNumber,Date,Source,Customer,Phone,PaymentMode,Status,Subtotal,TaxableAmount,CGST,SGST,TotalGST,GrandTotal,PaidAmount";
    const rows = invoices.map((i) => {
      const taxable = Number(i.subtotal) - Number(i.discountAmount ?? 0);
      const halfGst = Math.round((Number(i.gstAmount) / 2) * 100) / 100;
      return [
        toCsvCell(i.invoiceNumber),
        toCsvCell(i.createdAt),
        toCsvCell(i.source ?? "BILLING"),
        toCsvCell(i.customerName),
        toCsvCell(i.customerPhone ?? ""),
        toCsvCell(i.paymentMode),
        toCsvCell(i.deletedAt ? "DELETED" : i.status),
        i.subtotal,
        Math.max(0, Math.round(taxable * 100) / 100),
        halfGst,
        halfGst,
        i.gstAmount,
        i.grandTotal,
        i.paidAmount,
      ].join(",");
    });
    const blob = new Blob([header + "\n" + rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-gst-history-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Sales & GST CSV exported!", "info");
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/billing">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>POS Billing</span>
            </Button>
          </Link>
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900">
              Sales History &amp; Invoices
            </h1>
            <p className="text-xs text-slate-500">
              Search invoices, sync converted quotations, add sales, and manage GST bills
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </Button>
          <Button variant="accent" size="sm" onClick={openAddSale}>
            <Plus className="w-4 h-4" />
            <span>Add Sale</span>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={statusFilter === st ? "primary" : "outline"}
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                >
                  {st}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                className="w-36"
              >
                {SOURCE_FILTERS.map((sf) => (
                  <option key={sf} value={sf}>
                    {sf === "ALL" ? "All Sources" : sf}
                  </option>
                ))}
              </Select>
              {isAdmin && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDeleted}
                    onChange={(e) => {
                      setIncludeDeleted(e.target.checked);
                      setPage(1);
                    }}
                  />
                  <span>Show Deleted</span>
                </label>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search invoice #, customer, or phone..."
                className="pl-9"
              />
            </div>
            <Input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
            <Input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading sales history...
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No invoices match your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => {
                    const isDeleted = Boolean(inv.deletedAt);
                    const qRefId = inv.sourceQuotationId || inv.quotationId;
                    return (
                      <TableRow
                        key={inv.id}
                        className={isDeleted ? "opacity-60 bg-rose-50/40" : undefined}
                      >
                        <TableCell className="font-mono font-bold text-primary-900 whitespace-nowrap">
                          {inv.invoiceNumber}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {new Date(inv.createdAt).toLocaleDateString("en-IN")}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          <Badge variant="info">{inv.source || "BILLING"}</Badge>
                          {qRefId && (
                            <div className="mt-0.5">
                              <Link
                                href={`/admin/quotations/${qRefId}`}
                                className="text-[11px] text-primary-800 hover:underline font-mono"
                              >
                                {inv.quotation?.quotationNumber || "Quotation →"}
                              </Link>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-900 text-xs">
                            {inv.customerName}
                          </div>
                          {inv.customerPhone && (
                            <div className="text-[11px] text-slate-400">
                              {inv.customerPhone}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">{inv.paymentMode}</TableCell>
                        <TableCell>
                          {isDeleted ? (
                            <div>
                              <Badge variant="danger">DELETED</Badge>
                              {inv.deleteReason && (
                                <div className="text-[10px] text-rose-700 mt-0.5">
                                  {inv.deleteReason}
                                </div>
                              )}
                            </div>
                          ) : (
                            <Badge
                              variant={
                                inv.status === "PAID"
                                  ? "success"
                                  : inv.status === "VOID"
                                  ? "danger"
                                  : "warning"
                              }
                            >
                              {inv.status}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums whitespace-nowrap">
                          {formatINR(inv.grandTotal)}
                        </TableCell>
                        <TableCell className="text-right space-x-1 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelected(inv)}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Reprint</span>
                          </Button>
                          {isAdmin && !isDeleted && inv.status !== "VOID" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openEditSale(inv)}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleVoid(inv.id, inv.invoiceNumber)
                                }
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Void</span>
                              </Button>
                            </>
                          )}
                          {isAdmin && !isDeleted && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setDeleteTarget(inv);
                                setDeleteReason("");
                              }}
                              title="Soft Delete Sale"
                            >
                              <Trash2 className="w-4 h-4 text-rose-600" />
                            </Button>
                          )}
                          {isAdmin && isDeleted && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRestore(inv)}
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Restore</span>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {/* Totals Summary Row */}
                  <TableRow className="bg-slate-50 font-bold">
                    <TableCell colSpan={6} className="text-right text-xs">
                      Filtered Active Totals ({totalCount} invoices):
                    </TableCell>
                    <TableCell className="text-right text-primary-900">
                      {formatINR(totals.grandTotal)}
                    </TableCell>
                    <TableCell className="text-right text-[11px] text-emerald-700">
                      Paid: {formatINR(totals.paidAmount)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
          {totalCount > pageSize && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 text-xs">
              <span className="text-slate-500">
                Page {page} of {totalPages} ({totalCount} total)
              </span>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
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
        </CardContent>
      </Card>

      {/* Add / Edit Sale Modal */}
      <Dialog
        open={saleModalOpen}
        onClose={() => setSaleModalOpen(false)}
        title={
          editingSale
            ? `Edit Invoice — ${editingSale.invoiceNumber}`
            : "Add New Sale"
        }
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveSale} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Customer</label>
              <Select
                value={formCustomerId}
                onChange={(e) => setFormCustomerId(e.target.value)}
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Mode</label>
              <Select
                value={formPaymentMode}
                onChange={(e) => setFormPaymentMode(e.target.value)}
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="CREDIT">Credit (Udhaar)</option>
              </Select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Date</label>
              <Input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex-1 min-w-[200px]">
              <label className="block font-semibold mb-1">Add Product</label>
              <Select
                value={pickerProductId}
                onChange={(e) => setPickerProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — {formatINR(p.sellingPrice)} [Stock:{" "}
                    {p.stockQty}]
                  </option>
                ))}
              </Select>
            </div>
            <Button type="button" onClick={addPickerLine}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Item</span>
            </Button>
          </div>

          {formItems.length > 0 && (
            <div className="overflow-x-auto border rounded-xl">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Rate (₹)</TableHead>
                    <TableHead className="text-right">Disc (₹)</TableHead>
                    <TableHead className="text-right">GST %</TableHead>
                    <TableHead className="text-right">Remove</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {formItems.map((l, idx) => (
                    <TableRow key={`${l.productId}-${idx}`}>
                      <TableCell className="font-medium">{l.name}</TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={l.quantity}
                          onChange={(e) => {
                            const val = Math.max(0.01, Number(e.target.value) || 0.01);
                            setFormItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, quantity: val } : x
                              )
                            );
                          }}
                          className="w-20 ml-auto text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.unitPrice}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setFormItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, unitPrice: val } : x
                              )
                            );
                          }}
                          className="w-24 ml-auto text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.discount}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setFormItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, discount: val } : x
                              )
                            );
                          }}
                          className="w-20 ml-auto text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">{l.gstPercent}%</TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setFormItems((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">
                Overall Discount (₹)
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={formDiscount}
                onChange={(e) => setFormDiscount(e.target.value)}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Paid Amount (₹)</label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Auto"
                value={formPaidAmount}
                onChange={(e) => setFormPaidAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Notes</label>
              <Input
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Optional invoice note"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              Taxable: <strong>{formatINR(formTotals.subtotal)}</strong> • GST:{" "}
              <strong>{formatINR(formTotals.tax)}</strong>
            </div>
            <div className="text-sm font-bold text-primary-900">
              Grand Total: {formatINR(formTotals.grand)}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaleModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={savingSale}>
              {savingSale
                ? "Saving..."
                : editingSale
                ? "Save Invoice Changes"
                : "Create Sale"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Soft Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete Invoice — ${deleteTarget?.invoiceNumber ?? ""}`}
      >
        <form onSubmit={handleSoftDelete} className="space-y-4 text-xs">
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-rose-900">
            This will soft-delete the invoice, restore stock quantities, and reverse any reward points earned on this bill. Admins can restore it later.
          </div>
          <div>
            <label className="block font-semibold mb-1">
              Deletion Reason * (min 3 characters)
            </label>
            <Input
              required
              minLength={3}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="e.g. Duplicate entry / Customer cancelled"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={deleting}>
              {deleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </form>
      </Dialog>

      <InvoiceReceiptDialog
        invoice={selected}
        settings={settings}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
