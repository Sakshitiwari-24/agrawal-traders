"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, RotateCcw, Search } from "lucide-react";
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
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface InvoiceRow extends InvoiceReceiptData {
  id: string;
  voidReason: string | null;
}

const STATUS_FILTERS = ["ALL", "PAID", "PARTIAL", "UNPAID", "VOID"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

export default function BillingHistoryPage() {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [settings, setSettings] = useState<ShopSettingsInfo | null>(null);
  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [invRes, setRes] = await Promise.all([
        fetch("/api/invoices"),
        fetch("/api/settings"),
      ]);
      const invData = await invRes.json();
      setInvoices(invData.invoices ?? []);
      if (setRes.ok) {
        const setData = await setRes.json();
        setSettings(setData.settings ?? null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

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
      load();
    } else {
      toast("Only Admin can void invoices", "error");
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "ALL" && inv.status !== statusFilter) return false;
      const dateStr = inv.createdAt.slice(0, 10);
      if (from && dateStr < from) return false;
      if (to && dateStr > to) return false;
      if (
        q &&
        !inv.invoiceNumber.toLowerCase().includes(q) &&
        !inv.customerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [invoices, query, statusFilter, from, to]);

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
              Sales History &amp; Reprint
            </h1>
            <p className="text-xs text-slate-500">
              Search invoices by number, customer, or date and reprint GST bills
            </p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? "primary" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Invoice # or customer..."
                className="pl-9"
              />
            </div>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-36"
              title="From date"
            />
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-36"
              title="To date"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading sales history...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No sales match your search filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-semibold text-primary-900">
                      {inv.invoiceNumber}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(inv.createdAt).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell>
                      <div>{inv.customerName}</div>
                      {inv.customerPhone && (
                        <div className="text-[11px] text-slate-400">
                          {inv.customerPhone}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{inv.paymentMode}</TableCell>
                    <TableCell>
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
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      {formatINR(inv.grandTotal)}
                    </TableCell>
                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelected(inv)}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Reprint</span>
                      </Button>
                      {inv.status !== "VOID" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVoid(inv.id, inv.invoiceNumber)}
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                          <span>Void</span>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <InvoiceReceiptDialog
        invoice={selected}
        settings={settings}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
