"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShoppingCart } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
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
import { formatINR } from "@/lib/utils";

export const POS_QUOTATION_KEY = "at_pos_from_quotation";

export interface ConvertibleQuotationItem {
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
}

export interface ConvertibleQuotation {
  id: string;
  quotationNumber: string;
  revisionNo?: number;
  customerId?: string | null;
  customerName: string;
  items: ConvertibleQuotationItem[];
}

export function ConvertToBillDialog({
  quotation,
  onClose,
}: {
  quotation: ConvertibleQuotation | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [convertingDirect, setConvertingDirect] = useState(false);

  useEffect(() => {
    if (!quotation) return;
    const initSel: Record<string, boolean> = {};
    const initQty: Record<string, string> = {};
    for (const it of quotation.items) {
      const rem = Math.max(
        0,
        Math.round((it.quantity - it.billedQty) * 100) / 100
      );
      initSel[it.id] = rem > 0;
      initQty[it.id] = String(rem);
    }
    setSelected(initSel);
    setQtys(initQty);
  }, [quotation]);

  if (!quotation) return null;

  const handleProceed = () => {
    const chosenLines = quotation.items
      .filter((it) => selected[it.id])
      .map((it) => {
        const remaining = Math.max(
          0,
          Math.round((it.quantity - it.billedQty) * 100) / 100
        );
        const requested = Math.min(
          remaining,
          Math.max(0, Number(qtys[it.id]) || 0)
        );
        return { item: it, qty: requested, remaining };
      })
      .filter((x) => x.qty > 0);

    if (chosenLines.length === 0) {
      toast("Select at least one remaining item to bill.", "error");
      return;
    }

    const payload = {
      quotationId: quotation.id,
      quotationNumber: quotation.quotationNumber,
      customerId: quotation.customerId || "",
      customerName: quotation.customerName,
      items: chosenLines.map(({ item, qty, remaining }) => ({
        quotationItemId: item.id,
        productId: item.productId,
        name: item.description,
        unit: item.unit,
        quantity: qty,
        maxQuotationRemaining: remaining,
        unitPrice: item.rate,
        discountPercent: item.discountPercent,
        discount:
          Math.round(
            item.rate * qty * (item.discountPercent / 100) * 100
          ) / 100,
        gstPercent: item.gstPercent,
      })),
    };

    try {
      sessionStorage.setItem(POS_QUOTATION_KEY, JSON.stringify(payload));
    } catch {
      toast("Could not store bill draft in session.", "error");
      return;
    }

    onClose();
    router.push(`/admin/billing?fromQuotation=${quotation.id}`);
  };

  const handleDirectConvert = async () => {
    setConvertingDirect(true);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "convert_to_sale",
          paymentMode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Conversion failed", "error");
        return;
      }
      toast(
        `Converted to Invoice ${data.invoice?.invoiceNumber ?? ""} in Sales History!`,
        "success"
      );
      onClose();
      router.push("/admin/billing/history");
    } finally {
      setConvertingDirect(false);
    }
  };

  return (
    <Dialog
      open={Boolean(quotation)}
      onClose={onClose}
      title={`Convert to Bill — ${quotation.quotationNumber}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-600">
          Select items and quantities to convert into a POS invoice for{" "}
          <strong>{quotation.customerName}</strong>. Quoted rates and discounts
          remain locked.
        </p>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Rate (Disc%)</TableHead>
              <TableHead className="text-right">Quoted / Billed</TableHead>
              <TableHead className="text-right">Qty to Bill</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {quotation.items.map((it) => {
              const rem = Math.max(
                0,
                Math.round((it.quantity - it.billedQty) * 100) / 100
              );
              const fullyBilled = rem <= 0;

              return (
                <TableRow
                  key={it.id}
                  className={fullyBilled ? "opacity-50" : ""}
                >
                  <TableCell>
                    <input
                      type="checkbox"
                      disabled={fullyBilled}
                      checked={Boolean(selected[it.id])}
                      onChange={(e) =>
                        setSelected((prev) => ({
                          ...prev,
                          [it.id]: e.target.checked,
                        }))
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-slate-900">
                      {it.description}
                    </div>
                    <div className="text-[11px] text-slate-400">{it.brand}</div>
                  </TableCell>
                  <TableCell className="text-right">
                    {formatINR(it.rate)}
                    {it.discountPercent > 0 && (
                      <div className="text-[10px] text-emerald-700">
                        -{it.discountPercent}%
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <span>
                      {it.quantity} / {it.billedQty} {it.unit}
                    </span>
                    <div>
                      <Badge variant={fullyBilled ? "success" : "info"}>
                        Rem: {rem}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      min="0"
                      max={rem}
                      step="0.01"
                      disabled={fullyBilled || !selected[it.id]}
                      value={qtys[it.id] ?? "0"}
                      onChange={(e) => {
                        const v = Math.min(
                          rem,
                          Math.max(0, Number(e.target.value) || 0)
                        );
                        setQtys((prev) => ({ ...prev, [it.id]: String(v) }));
                      }}
                      className="w-24 ml-auto text-right"
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              Direct Sale Payment:
            </span>
            <Select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-28 h-8 text-xs"
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CREDIT">Credit</option>
            </Select>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="outline"
              disabled={convertingDirect}
              onClick={handleProceed}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Partial in POS</span>
            </Button>
            <Button
              variant="accent"
              disabled={convertingDirect}
              onClick={handleDirectConvert}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {convertingDirect ? "Converting..." : "Convert Full to Sale"}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
