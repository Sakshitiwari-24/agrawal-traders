"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MessageCircle, Minus, Plus, Send, Trash2 } from "lucide-react";
import { useCart, useLanguage } from "@/components/providers/AppProviders";
import { buildWhatsAppCartUrl } from "@/lib/whatsapp";

export function EnquiryCartClient({ whatsappNumber }: { whatsappNumber: string }) {
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const { t } = useLanguage();

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [customerType, setCustomerType] = useState("Homeowner");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          phone,
          customer_type: customerType,
          message,
          source: "cart",
          items: items.map((item) => ({
            product_id: item.productId.startsWith("p-") ? null : item.productId,
            variant_id: item.variantId?.startsWith("v-") ? null : item.variantId ?? null,
            product_name: item.name,
            variant_label: item.variantLabel ?? null,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error ?? "Failed to submit quote." });
      } else {
        setStatusMsg({
          type: "ok",
          text: "Quote request saved! Our team will contact you shortly.",
        });
        clearCart();
        setCustomerName("");
        setPhone("");
        setMessage("");
      }
    } catch {
      setStatusMsg({ type: "err", text: "Network error. Please try WhatsApp." });
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-slate-900 mb-3">
          {t("enquiryCart")}
        </h1>
        {statusMsg && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {statusMsg.text}
          </div>
        )}
        <p className="text-slate-600 mb-6">
          Your enquiry cart is empty. Add products from the catalogue to request a
          combined quote on WhatsApp or save a quote request.
        </p>
        <Link
          href="/catalogue"
          className="inline-block bg-primary-800 hover:bg-primary-900 text-white font-semibold px-6 py-3 rounded-xl"
        >
          {t("browseCatalogue")}
        </Link>
      </div>
    );
  }

  const whatsappUrl = buildWhatsAppCartUrl(
    whatsappNumber,
    items,
    customerName || undefined,
    phone || undefined
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
        {t("enquiryCart")} ({items.length} item{items.length === 1 ? "" : "s"})
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Items List */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <div
              key={`${item.productId}-${item.variantId ?? "base"}`}
              className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4"
            >
              <div className="relative w-20 h-20 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                <Image
                  src={item.imageUrl}
                  alt={item.name}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="flex-1 min-w-0">
                <Link
                  href={`/products/${item.slug}`}
                  className="font-heading font-semibold text-slate-900 hover:text-primary-800 block truncate"
                >
                  {item.name}
                </Link>
                {item.variantLabel && (
                  <p className="text-xs text-slate-500">Variant: {item.variantLabel}</p>
                )}
                <p className="text-sm font-semibold text-primary-900 mt-1">
                  {item.showPrice && item.price != null
                    ? `₹${item.price.toLocaleString("en-IN")}`
                    : t("askPrice")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center border border-slate-300 rounded-lg">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.productId, item.variantId, item.quantity - 1)
                    }
                    className="p-1.5 text-slate-600 hover:bg-slate-100"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.productId, item.variantId, item.quantity + 1)
                    }
                    className="p-1.5 text-slate-600 hover:bg-slate-100"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item.productId, item.variantId)}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                  aria-label="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Quote Submission & WhatsApp */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-fit space-y-5">
          <h2 className="font-heading font-bold text-lg text-slate-900">
            Request Quote
          </h2>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{t("sendAllWhatsApp")}</span>
          </a>

          <div className="relative text-center text-xs text-slate-400">
            <span className="bg-white px-2 relative z-10">OR SAVE QUOTE REQUEST</span>
            <div className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
          </div>

          <form onSubmit={handleSaveQuote} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Rajesh Sharma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone / WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                I am a
              </label>
              <select
                value={customerType}
                onChange={(e) => setCustomerType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="Homeowner">Homeowner</option>
                <option value="Contractor">Contractor</option>
                <option value="Plumber">Plumber</option>
                <option value="Builder">Builder</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Site Address / Notes
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Delivery location or special requirements..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            {statusMsg && (
              <div
                className={`p-3 rounded-lg text-xs font-medium ${
                  statusMsg.type === "ok"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 bg-primary-800 hover:bg-primary-900 text-white font-semibold py-3 px-4 rounded-xl disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? "Sending..." : t("sendQuoteRequest")}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
