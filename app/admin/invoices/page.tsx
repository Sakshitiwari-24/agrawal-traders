"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Eye, RotateCcw, Search } from "lucide-react";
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

export default function AdminInvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [settings, setSettings] = useState<ShopSettingsInfo | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(
    null
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const load = async () => {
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
  };

  useEffect(() => {
    load();
  }, []);

  const handleVoid = async (id: string, no: string) => {
    const reason = prompt(`Enter reason to void/return ${no}:`);
    if (!reason) return;
    await fetch("/api/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reason }),
    });
    load();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "ALL" && inv.status !== statusFilter) return false;
      if (
        q &&
        !inv.invoiceNumber.toLowerCase().includes(q) &&
        !inv.customerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [invoices, query, statusFilter]);

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold text-slate-900">
        Invoices &amp; Sales Returns
      </h1>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-3">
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
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search invoice # or customer..."
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center text-slate-400 py-8"
                  >
                    No invoices match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-semibold text-primary-900">
                      {inv.invoiceNumber}
                      <div className="text-[11px] text-slate-400 font-normal">
                        {new Date(inv.createdAt).toLocaleDateString("en-IN")}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>{inv.customerName}</div>
                      {inv.customerPhone && (
                        <div className="text-[11px] text-slate-400">
                          {inv.customerPhone}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {inv.paymentMode}
                    </TableCell>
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
                      {inv.status === "VOID" && inv.voidReason && (
                        <div className="text-[11px] text-rose-600 mt-0.5 max-w-[180px] truncate">
                          {inv.voidReason}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(inv.grandTotal)}
                    </TableCell>
                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedInvoice(inv)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View / Print</span>
                      </Button>
                      {inv.status !== "VOID" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVoid(inv.id, inv.invoiceNumber)}
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                          <span>Void / Return</span>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <InvoiceReceiptDialog
        invoice={selectedInvoice}
        settings={settings}
        onClose={() => setSelectedInvoice(null)}
      />
    </div>
  );
}
