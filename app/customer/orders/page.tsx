"use client";

import React, { useEffect, useState } from "react";
import { Eye } from "lucide-react";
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
  CardTitle,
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
}

interface QuoteRow {
  id: string;
  quoteNumber: string;
  status: string;
  createdAt: string;
  items: { productName: string; quantity: number; unit: string }[];
}

export default function CustomerOrdersPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [settings, setSettings] = useState<ShopSettingsInfo | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(
    null
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/invoices").then((r) => r.json()),
      fetch("/api/quotes").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([invData, quoteData, setData]) => {
      setInvoices(invData.invoices ?? []);
      setQuotes(quoteData.quotes ?? []);
      setSettings(setData.settings ?? null);
    });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold text-slate-900">
        My Invoices &amp; Quote Requests
      </h1>

      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center text-slate-400 py-8"
                  >
                    No invoices yet.
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-semibold">
                      {inv.invoiceNumber}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(inv.createdAt).toLocaleDateString("en-IN")}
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
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedInvoice(inv)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View / Print</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quote Requests</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quote #</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotes.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="text-center text-slate-400 py-8"
                  >
                    No quote requests yet.
                  </TableCell>
                </TableRow>
              ) : (
                quotes.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-semibold">
                      {q.quoteNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      {q.items
                        .map((i) => `${i.productName} × ${i.quantity} ${i.unit}`)
                        .join(", ")}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={q.status === "CONVERTED" ? "success" : "warning"}
                      >
                        {q.status}
                      </Badge>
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
