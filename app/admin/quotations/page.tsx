"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  Eye,
  FilePlus2,
  GitBranch,
  IndianRupee,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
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
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { buildQuotationWhatsAppUrl } from "@/lib/quotation";
import { formatINR } from "@/lib/utils";

interface QuotationItemRow {
  id: string;
  productId: string;
  brand: string;
  description: string;
  quantity: number;
  billedQty: number;
  unit: string;
  rate: number;
  discountPercent: number;
  gstPercent: number;
  lineTotal: number;
}

interface QuotationListRow {
  id: string;
  quotationNumber: string;
  displayNumber: string;
  parentQuotationId: string | null;
  revisionNo: number;
  isSuperseded: boolean;
  requestGroupId: string | null;
  brand: string | null;
  brands: string[];
  groupSize: number;
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  date: string;
  validUntil: string;
  followUpDate: string | null;
  status: string;
  effectiveStatus: string;
  grandTotal: number;
  items: QuotationItemRow[];
}

interface QuotationStats {
  openCount: number;
  pendingValue: number;
  followUpsDueToday: number;
  acceptedThisMonth: number;
}

function statusBadgeVariant(
  status: string
): "default" | "success" | "warning" | "danger" | "info" {
  switch (status) {
    case "ACCEPTED":
    case "CONVERTED":
      return "success";
    case "SENT":
      return "info";
    case "PARTIALLY_BILLED":
      return "warning";
    case "REJECTED":
    case "EXPIRED":
      return "danger";
    default:
      return "default";
  }
}

export default function AdminQuotationsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [quotations, setQuotations] = useState<QuotationListRow[]>([]);
  const [stats, setStats] = useState<QuotationStats>({
    openCount: 0,
    pendingValue: 0,
    followUpsDueToday: 0,
    acceptedThisMonth: 0,
  });
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [shopName, setShopName] = useState("Agrawal Traders");
  const [loading, setLoading] = useState(true);

  // Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Convert dialog
  const [convertTarget, setConvertTarget] =
    useState<ConvertibleQuotation | null>(null);

  const loadMeta = useCallback(async () => {
    const [mRes, cRes, sRes] = await Promise.all([
      fetch("/api/meta"),
      fetch("/api/customers"),
      fetch("/api/settings"),
    ]);
    if (mRes.ok) {
      const mData = await mRes.json();
      setBrands(mData.brands ?? []);
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setCustomers(cData.customers ?? []);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      if (sData.settings?.shopName) setShopName(sData.settings.shopName);
    }
  }, []);

  const loadQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (brandFilter) params.set("brand", brandFilter);
      if (customerFilter) params.set("customerId", customerFilter);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (query.trim()) params.set("q", query.trim());

      const res = await fetch(`/api/quotations?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setQuotations(data.quotations ?? []);
        if (data.stats) setStats(data.stats);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, brandFilter, customerFilter, from, to, query]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadQuotations();
  }, [loadQuotations]);

  // Group revisions right under their original root quotation
  const organizedRows = useMemo(() => {
    const roots = quotations.filter((q) => !q.parentQuotationId);
    const byParent = new Map<string, QuotationListRow[]>();
    const includedIds = new Set<string>();

    for (const q of quotations) {
      if (q.parentQuotationId) {
        const arr = byParent.get(q.parentQuotationId) ?? [];
        arr.push(q);
        byParent.set(q.parentQuotationId, arr);
      }
    }

    const ordered: QuotationListRow[] = [];
    for (const root of roots) {
      ordered.push(root);
      includedIds.add(root.id);
      const children = (byParent.get(root.id) ?? []).sort(
        (a, b) => a.revisionNo - b.revisionNo
      );
      for (const ch of children) {
        ordered.push(ch);
        includedIds.add(ch.id);
      }
    }
    // Include any orphan revision whose parent was filtered out
    for (const q of quotations) {
      if (!includedIds.has(q.id)) ordered.push(q);
    }
    return ordered;
  }, [quotations]);

  const handleStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/quotations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "status", status }),
    });
    if (res.ok) {
      toast(`Quotation marked ${status}`, "success");
      loadQuotations();
    } else {
      toast("Failed to update status", "error");
    }
  };

  const handleRevise = async (id: string) => {
    const res = await fetch(`/api/quotations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revise" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.quotation) {
      toast(`Created revision ${data.quotation.quotationNumber}`, "success");
      router.push(`/admin/quotations/${data.quotation.id}/edit`);
    } else {
      toast(data.error || "Failed to create revision", "error");
    }
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/quotations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.quotation) {
      toast(`Duplicated as ${data.quotation.quotationNumber}`, "success");
      router.push(`/admin/quotations/${data.quotation.id}/edit`);
    } else {
      toast(data.error || "Failed to duplicate quotation", "error");
    }
  };

  const handleDelete = async (q: QuotationListRow) => {
    if (!confirm(`Delete draft quotation ${q.displayNumber}?`)) return;
    const res = await fetch(`/api/quotations/${q.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(`Deleted ${q.displayNumber}`, "info");
      loadQuotations();
    } else {
      toast(data.error || "Cannot delete quotation", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Quotations
          </h1>
          <p className="text-xs text-slate-500">
            Create brand-grouped or split quotations, manage revisions, share via WhatsApp, and convert to GST bills
          </p>
        </div>
        <Link href="/admin/quotations/new">
          <Button variant="accent">
            <Plus className="w-4 h-4" />
            <span>New Quotation</span>
          </Button>
        </Link>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Open Quotations</p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                {stats.openCount}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
              <FilePlus2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Pending Value</p>
              <p className="font-heading text-2xl font-bold text-slate-900 mt-1">
                {formatINR(stats.pendingValue)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Follow-ups Due Today</p>
              <p className="font-heading text-2xl font-bold text-amber-700 mt-1">
                {stats.followUpsDueToday}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Accepted This Month</p>
              <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                {stats.acceptedThisMonth}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Table */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search quote #, customer, brand..."
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SENT">SENT</option>
              <option value="ACCEPTED">ACCEPTED</option>
              <option value="PARTIALLY_BILLED">PARTIALLY_BILLED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="EXPIRED">EXPIRED</option>
            </Select>
            <Select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.name}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
            >
              <option value="">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-1.5">
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                title="From date"
              />
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                title="To date"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading quotations...
            </div>
          ) : organizedRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No quotations found. Click &quot;New Quotation&quot; to create one.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date / Valid Until</TableHead>
                  <TableHead>Brand(s)</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Follow-up</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {organizedRows.map((q) => {
                  const isRevision = Boolean(q.parentQuotationId);
                  const canBill =
                    !q.isSuperseded &&
                    q.effectiveStatus !== "REJECTED" &&
                    q.items.some((it) => it.billedQty < it.quantity);

                  return (
                    <TableRow
                      key={q.id}
                      className={
                        q.isSuperseded
                          ? "opacity-60 bg-slate-50/80"
                          : isRevision
                          ? "bg-blue-50/30"
                          : ""
                      }
                    >
                      <TableCell>
                        <div className={isRevision ? "pl-4 border-l-2 border-primary-300" : ""}>
                          <Link
                            href={`/admin/quotations/${q.id}`}
                            className="font-semibold text-primary-900 hover:underline block"
                          >
                            {q.displayNumber}
                          </Link>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {q.revisionNo > 0 && (
                              <Badge variant="info">Rev R{q.revisionNo}</Badge>
                            )}
                            {q.isSuperseded && (
                              <Badge variant="default">Superseded</Badge>
                            )}
                            {q.groupSize > 1 && (
                              <Badge variant="warning">
                                Group of {q.groupSize}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900">
                          {q.customerName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {q.customerPhone ?? "Walk-in"}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                        <div>{new Date(q.date).toLocaleDateString("en-IN")}</div>
                        <div className="text-[11px] text-slate-400">
                          Valid: {new Date(q.validUntil).toLocaleDateString("en-IN")}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        {q.brand ? (
                          <Badge variant="info">{q.brand}</Badge>
                        ) : (
                          <span>{q.brands.join(", ") || "—"}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-bold whitespace-nowrap">
                        {formatINR(q.grandTotal)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(q.effectiveStatus)}>
                          {q.effectiveStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {q.followUpDate
                          ? new Date(q.followUpDate).toLocaleDateString("en-IN")
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          <Link href={`/admin/quotations/${q.id}`} title="View">
                            <Button size="sm" variant="outline">
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                          {q.status === "DRAFT" && !q.isSuperseded && (
                            <Link
                              href={`/admin/quotations/${q.id}/edit`}
                              title="Edit Draft"
                            >
                              <Button size="sm" variant="outline">
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                            </Link>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            title="Revise"
                            onClick={() => handleRevise(q.id)}
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            title="Duplicate"
                            onClick={() => handleDuplicate(q.id)}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                          <Link
                            href={`/admin/quotations/${q.id}?print=1`}
                            title="Print / PDF"
                          >
                            <Button size="sm" variant="outline">
                              <Printer className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                          <a
                            href={buildQuotationWhatsAppUrl(q, shopName)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Share WhatsApp"
                          >
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-emerald-700 border-emerald-200"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </Button>
                          </a>
                          {canBill && (
                            <Button
                              size="sm"
                              variant="accent"
                              title="Convert to Bill"
                              onClick={() => setConvertTarget(q)}
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          {!q.isSuperseded &&
                            q.effectiveStatus !== "ACCEPTED" &&
                            q.effectiveStatus !== "REJECTED" && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Mark Accepted"
                                  onClick={() => handleStatus(q.id, "ACCEPTED")}
                                  className="text-emerald-700"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Mark Rejected"
                                  onClick={() => handleStatus(q.id, "REJECTED")}
                                  className="text-rose-600"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                          {q.status === "DRAFT" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Delete Draft"
                              onClick={() => handleDelete(q)}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            </Button>
                          )}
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

      <ConvertToBillDialog
        quotation={convertTarget}
        onClose={() => setConvertTarget(null)}
      />
    </div>
  );
}
