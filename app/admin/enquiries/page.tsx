"use client";

import React, { useEffect, useState } from "react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";

interface QuoteRow {
  id: string;
  quoteNumber: string;
  status: string;
  notes: string | null;
  createdAt: string;
  user: { name: string; phone: string | null };
  items: { id: string; productName: string; quantity: number; unit: string }[];
}

const STATUS_FILTERS = ["ALL", "PENDING", "CONVERTED", "CANCELLED"] as const;

export default function AdminEnquiriesPage() {
  const { toast } = useToast();
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/quotes");
      const data = await res.json();
      setQuotes(data.quotes ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const convertToSale = async (q: QuoteRow) => {
    setBusyId(q.id);
    try {
      const res = await fetch("/api/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: q.id, action: "convert" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to convert enquiry", "error");
      } else {
        toast(
          `Converted ${q.quoteNumber} to Invoice ${
            data.invoice?.invoiceNumber ?? ""
          }`,
          "success"
        );
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  const cancelEnquiry = async (q: QuoteRow) => {
    setBusyId(q.id);
    try {
      const res = await fetch("/api/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: q.id, status: "CANCELLED" }),
      });
      if (res.ok) {
        toast(`Cancelled ${q.quoteNumber}`, "info");
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  const filtered = quotes.filter(
    (q) => filter === "ALL" || q.status === filter
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          Customer Enquiries &amp; Quote Requests
        </h1>
        <p className="text-xs text-slate-500">
          Review customer material enquiries and convert pending requests directly into GST bills
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <Button
              key={st}
              size="sm"
              variant={filter === st ? "primary" : "outline"}
              onClick={() => setFilter(st)}
            >
              {st}
            </Button>
          ))}
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading enquiries...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400 py-8">
              No enquiries match this status.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Enquiry #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-semibold text-primary-900">
                      {q.quoteNumber}
                      <div className="text-[11px] text-slate-400 font-normal">
                        {new Date(q.createdAt).toLocaleDateString("en-IN")}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>{q.user?.name}</div>
                      <div className="text-xs text-slate-400">
                        {q.user?.phone ?? "—"}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {q.items
                        .map((i) => `${i.productName} × ${i.quantity} ${i.unit}`)
                        .join(", ")}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {q.notes || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          q.status === "CONVERTED"
                            ? "success"
                            : q.status === "CANCELLED"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {q.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                      {q.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            disabled={busyId === q.id}
                            onClick={() => convertToSale(q)}
                          >
                            {busyId === q.id
                              ? "Working..."
                              : "Convert to Sale"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === q.id}
                            onClick={() => cancelEnquiry(q)}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
