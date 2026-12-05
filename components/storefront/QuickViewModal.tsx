"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ClipboardPlus, MessageCircle, X } from "lucide-react";
import { useCart, useLanguage } from "@/components/providers/AppProviders";
import { buildWhatsAppProductUrl } from "@/lib/whatsapp";
import type { Product } from "@/types/database";

export function QuickViewModal({
  product,
  whatsappNumber,
  onClose,
}: {
  product: Product;
  whatsappNumber: string;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  const primaryImage =
    product.images?.find((img) => img.is_primary)?.image_url ??
    product.images?.[0]?.image_url ??
    "/images/placeholder-hardware.svg";

  const specs = Object.entries(product.specs ?? {}).slice(0, 4);

  const handleAdd = () => {
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      unitLabel: product.unit?.short_label ?? "pc",
      mrp: product.mrp,
      price: product.selling_price ?? product.base_price,
      showPrice: product.show_price,
      imageUrl: primaryImage,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-square sm:aspect-auto bg-slate-100">
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            className="object-contain p-4"
          />
        </div>

        <div className="p-6 flex flex-col justify-between space-y-4 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="space-y-2 pr-6">
            <span className="text-xs font-semibold text-primary-700 uppercase">
              {product.brand?.name || product.category?.name}
            </span>
            <h3 className="font-heading text-lg font-bold text-slate-900">
              {product.name}
            </h3>
            <p className="text-xl font-bold text-primary-900">
              {product.show_price && product.base_price != null
                ? `₹${product.base_price.toLocaleString("en-IN")}`
                : t("askPrice")}
            </p>
            {product.description && (
              <p className="text-xs text-slate-600 line-clamp-3">
                {product.description}
              </p>
            )}

            {specs.length > 0 && (
              <div className="pt-2 space-y-1">
                {specs.map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between text-xs border-b border-slate-100 pb-1"
                  >
                    <span className="text-slate-500">{k}</span>
                    <span className="font-medium text-slate-800">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleAdd}
                className="inline-flex items-center justify-center gap-1.5 bg-primary-800 hover:bg-primary-900 text-white text-xs font-semibold py-2.5 px-3 rounded-lg"
              >
                {added ? <Check className="w-4 h-4" /> : <ClipboardPlus className="w-4 h-4" />}
                <span>{added ? "Added" : "Quote Cart"}</span>
              </button>
              <a
                href={buildWhatsAppProductUrl(
                  whatsappNumber,
                  product.name,
                  undefined,
                  product.sku
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2.5 px-3 rounded-lg"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
            <Link
              href={`/products/${product.slug}`}
              onClick={onClose}
              className="block text-center text-xs font-semibold text-primary-800 hover:underline pt-1"
            >
              View Full Specifications →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
