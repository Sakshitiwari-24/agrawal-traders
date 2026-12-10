"use client";

import React, { useState } from "react";
import { MessageCircle, Printer, QrCode } from "lucide-react";
import { Button, Dialog } from "@/components/ui/primitives";
import { amountInWordsINR, formatINR } from "@/lib/utils";

export interface ShopSettingsInfo {
  shopName: string;
  address: string;
  phone: string;
  gstin: string;
  upiId: string | null;
  invoiceFooter: string;
}

export interface InvoiceReceiptItem {
  id: string;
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

export interface InvoiceReceiptData {
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string | null;
  paymentMode: string;
  subtotal: number;
  gstAmount: number;
  discountAmount: number;
  dealerDiscountPercent?: number;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  grandTotal: number;
  paidAmount: number;
  status: string;
  createdAt: string;
  items: InvoiceReceiptItem[];
}

function buildWhatsAppUrl(
  invoice: InvoiceReceiptData,
  shopName: string
): string {
  const dateStr = new Date(invoice.createdAt).toLocaleDateString("en-IN");
  const itemLines = invoice.items
    .map(
      (it) =>
        `• ${it.productName} (${it.quantity} ${it.unit}) - ${formatINR(
          it.lineTotal
        )}`
    )
    .join("\n");

  const text = [
    `*${shopName}*`,
    `Invoice: *${invoice.invoiceNumber}*`,
    `Date: ${dateStr}`,
    `Customer: ${invoice.customerName}`,
    "",
    "*Items:*",
    itemLines,
    "",
    `Grand Total: *${formatINR(invoice.grandTotal)}*`,
    `Paid (${invoice.paymentMode}): ${formatINR(invoice.paidAmount)}`,
    `Status: ${invoice.status}`,
  ].join("\n");

  const rawDigits = (invoice.customerPhone ?? "").replace(/\D/g, "");
  const cleanPhone =
    rawDigits.length === 10
      ? `91${rawDigits}`
      : rawDigits.length > 10
      ? rawDigits
      : "";

  const encoded = encodeURIComponent(text);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function InvoiceReceiptDialog({
  invoice,
  settings,
  onClose,
}: {
  invoice: InvoiceReceiptData | null;
  settings: ShopSettingsInfo | null;
  onClose: () => void;
}) {
  const [receiptFormat, setReceiptFormat] = useState<"a4" | "thermal">("a4");

  if (!invoice) {
    return null;
  }

  const shopName = settings?.shopName || "Agrawal Traders";
  const cgst = Math.round((invoice.gstAmount / 2) * 100) / 100;
  const sgst = Math.round((invoice.gstAmount / 2) * 100) / 100;
  const whatsappUrl = buildWhatsAppUrl(invoice, shopName);

  return (
    <Dialog
      open={Boolean(invoice)}
      onClose={onClose}
      title={`Invoice ${invoice.invoiceNumber}`}
      maxWidth={receiptFormat === "thermal" ? "max-w-sm" : "max-w-xl"}
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2 print:hidden">
          <span className="text-[11px] font-semibold text-slate-500 uppercase">
            Print Format
          </span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={receiptFormat === "a4" ? "primary" : "outline"}
              onClick={() => setReceiptFormat("a4")}
            >
              A4 Tax Invoice
            </Button>
            <Button
              type="button"
              size="sm"
              variant={receiptFormat === "thermal" ? "primary" : "outline"}
              onClick={() => setReceiptFormat("thermal")}
            >
              80mm Thermal
            </Button>
          </div>
        </div>

        <div
          className={
            receiptFormat === "thermal"
              ? "max-w-[300px] mx-auto border border-dashed border-slate-300 p-3 rounded font-mono text-[11px] space-y-3"
              : "space-y-4"
          }
        >
          <div
            className={
              receiptFormat === "thermal"
                ? "text-center border-b border-dashed pb-2 space-y-0.5"
                : "flex justify-between border-b pb-3"
            }
          >
            <div>
              <div className="font-bold text-base text-primary-900">
                {shopName}
              </div>
              {settings?.address && (
                <div className="text-[11px] text-slate-500">
                  {settings.address}
                </div>
              )}
              {(settings?.phone || settings?.gstin) && (
                <div className="text-[11px] text-slate-500">
                  {settings.phone ? `Ph: ${settings.phone}` : ""}
                  {settings.phone && settings.gstin ? " • " : ""}
                  {settings.gstin ? `GSTIN: ${settings.gstin}` : ""}
                </div>
              )}
              <div className="text-slate-600 mt-1">
                Customer: {invoice.customerName}
              </div>
            </div>
            <div className={receiptFormat === "thermal" ? "pt-1" : "text-right"}>
              <div className="font-bold">{invoice.invoiceNumber}</div>
              <div className="text-slate-500">
                {new Date(invoice.createdAt).toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] font-semibold text-slate-600">
                {invoice.status}
              </div>
            </div>
          </div>

          <table className="w-full text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-1.5 text-left">Item</th>
                {receiptFormat === "a4" && (
                  <th className="p-1.5 text-left">HSN</th>
                )}
                <th className="p-1.5 text-right">Qty</th>
                <th className="p-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoice.items.map((it) => (
                <tr key={it.id}>
                  <td className="p-1.5">
                    <div>{it.productName}</div>
                    {(it.discount ?? 0) > 0 && (
                      <div className="text-[10px] text-emerald-700">
                        Item Disc: -{formatINR(it.discount ?? 0)}
                      </div>
                    )}
                  </td>
                  {receiptFormat === "a4" && (
                    <td className="p-1.5 text-slate-500">
                      {it.hsnCode || "-"}
                    </td>
                  )}
                  <td className="p-1.5 text-right">
                    {it.quantity} {it.unit}
                  </td>
                  <td className="p-1.5 text-right font-semibold">
                    {formatINR(it.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t pt-2 space-y-1 text-right">
            <div>Subtotal: {formatINR(invoice.subtotal)}</div>
            <div>
              CGST ({formatINR(cgst)}) + SGST ({formatINR(sgst)}):{" "}
              {formatINR(invoice.gstAmount)}
            </div>
            {invoice.discountAmount > 0 && (
              <div>Discount: -{formatINR(invoice.discountAmount)}</div>
            )}
            {(invoice.dealerDiscountPercent ?? 0) > 0 && (
              <div className="text-emerald-700">
                Dealer Discount Applied: {invoice.dealerDiscountPercent}%
              </div>
            )}
            {(invoice.pointsDiscount ?? 0) > 0 && (
              <div className="text-emerald-700">
                Rewards Redeemed ({invoice.pointsRedeemed} pts): -
                {formatINR(invoice.pointsDiscount ?? 0)}
              </div>
            )}
            <div className="text-base font-bold text-primary-900">
              Grand Total: {formatINR(invoice.grandTotal)}
            </div>
            {(invoice.pointsEarned ?? 0) > 0 && (
              <div className="text-amber-700 font-semibold">
                Reward Points Earned: +{invoice.pointsEarned} pts
              </div>
            )}
            <div className="text-[11px] text-slate-600 italic">
              {amountInWordsINR(invoice.grandTotal)}
            </div>
            <div className="text-emerald-700 font-semibold">
              Paid ({invoice.paymentMode}): {formatINR(invoice.paidAmount)}
            </div>
          </div>

          {settings?.upiId && invoice.grandTotal > 0 && (
            <div className="border-t pt-3 flex flex-col items-center gap-1.5 text-center">
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                <QrCode className="w-3.5 h-3.5 text-primary-700" />
                <span>Scan to Pay via UPI</span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=130x130&data=${encodeURIComponent(
                  `upi://pay?pa=${settings.upiId}&pn=${shopName}&am=${invoice.grandTotal.toFixed(
                    2
                  )}&cu=INR&tn=${invoice.invoiceNumber}`
                )}`}
                alt="UPI Payment QR Code"
                width={130}
                height={130}
                className="rounded border border-slate-200 p-1 bg-white"
              />
              <div className="text-[11px] text-slate-500 font-mono">
                {settings.upiId} • {formatINR(invoice.grandTotal)}
              </div>
            </div>
          )}

          {settings?.invoiceFooter && (
            <div className="border-t pt-2 text-center text-[11px] text-slate-500">
              {settings.invoiceFooter}
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 print:hidden">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            <Button
              type="button"
              variant="outline"
              className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Share WhatsApp</span>
            </Button>
          </a>
          <Button variant="accent" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
