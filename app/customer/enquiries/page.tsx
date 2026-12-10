"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Send, Store, Trash2 } from "lucide-react";
import {
  readEnquiryBasket,
  saveEnquiryBasket,
  type StoredEnquiryItem,
} from "@/components/customer/CustomerCatalogue";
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

interface QuoteRow {
  id: string;
  quoteNumber: string;
  status: string;
  notes: string | null;
  createdAt: string;
  items: {
    id: string;
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
  }[];
}

export default function CustomerEnquiriesPage() {
  const { toast } = useToast();
  const [basket, setBasket] = useState<StoredEnquiryItem[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadQuotes = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/quotes");
      if (res.ok) {
        const data = await res.json();
        setQuotes(data.quotes ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setBasket(readEnquiryBasket());
    loadQuotes();
  }, []);

  const updateQty = (productId: string, nextQty: number) => {
    const updated =
      nextQty <= 0
        ? basket.filter((i) => i.productId !== productId)
        : basket.map((i) =>
            i.productId === productId ? { ...i, quantity: nextQty } : i
          );
    setBasket(updated);
    saveEnquiryBasket(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (basket.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: basket,
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        toast("Failed to submit enquiry", "error");
        return;
      }
      saveEnquiryBasket([]);
      setBasket([]);
      setNotes("");
      toast("Enquiry submitted to Agrawal Traders!", "success");
      await loadQuotes();
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedTotal = basket.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            My Enquiries
          </h1>
          <p className="text-xs text-slate-500">
            Review selected materials, submit your enquiry list, and track shop responses
          </p>
        </div>
        <Link href="/customer">
          <Button variant="outline">
            <Store className="w-4 h-4" />
            <span>Browse Catalogue</span>
          </Button>
        </Link>
      </div>

      {/* Current Enquiry List Basket */}
      <Card>
        <CardHeader>
          <CardTitle>Current Enquiry List ({basket.length} items)</CardTitle>
        </CardHeader>
        <CardContent>
          {basket.length === 0 ? (
            <div className="text-center py-6 space-y-2">
              <p className="text-xs text-slate-500">
                Your enquiry list is empty. Browse products to add items.
              </p>
              <Link href="/customer">
                <Button size="sm" variant="accent">
                  Explore Products
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="text-right">Est. Subtotal</TableHead>
                    <TableHead className="text-right">Remove</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {basket.map((item) => (
                    <TableRow key={item.productId}>
                      <TableCell className="font-semibold text-slate-900">
                        {item.productName}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {formatINR(item.unitPrice)} / {item.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(e) =>
                            updateQty(
                              item.productId,
                              Math.max(1, Number(e.target.value) || 1)
                            )
                          }
                          className="w-20 ml-auto text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(item.unitPrice * item.quantity)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => updateQty(item.productId, 0)}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    Site Address / Delivery Notes (Optional)
                  </label>
                  <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Need delivery tomorrow morning at Sector 14 site"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="text-right text-xs text-slate-600">
                    Est. Subtotal:{" "}
                    <strong className="text-sm text-primary-900">
                      {formatINR(estimatedTotal)}
                    </strong>
                  </div>
                  <Button
                    type="submit"
                    variant="accent"
                    disabled={submitting}
                    className="w-full"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting ? "Submitting..." : "Submit Enquiry List"}
                    </span>
                  </Button>
                </div>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Submitted Enquiries */}
      <Card>
        <CardHeader>
          <CardTitle>Submitted Enquiries ({quotes.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading your enquiries...
            </div>
          ) : quotes.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No enquiries submitted yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Enquiry #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {quotes.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-semibold text-primary-900">
                      {q.quoteNumber}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(q.createdAt).toLocaleDateString("en-IN")}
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
