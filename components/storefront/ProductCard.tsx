"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ClipboardPlus, Eye, MessageCircle } from "lucide-react";
import { useCart, useLanguage } from "@/components/providers/AppProviders";
import { QuickViewModal } from "@/components/storefront/QuickViewModal";
import { buildWhatsAppProductUrl } from "@/lib/whatsapp";
import type { Product } from "@/types/database";

export function ProductCard({
  product,
  whatsappNumber,
}: {
  product: Product;
  whatsappNumber: string;
}) {
  const { locale, t } = useLanguage();
  const { addItem } = useCart();
  const [added, setAdded] = React.useState(false);
  const [quickViewOpen, setQuickViewOpen] = React.useState(false);

  const primaryImage =
    product.images?.find((img) => img.is_primary)?.image_url ??
    product.images?.[0]?.image_url ??
    null;

  const displayName =
    locale === "hi" && product.name_hi ? product.name_hi : product.name;

  const handleAdd = () => {
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      unitLabel: product.unit?.short_label ?? "pc",
      mrp: product.mrp,
      price: product.selling_price ?? product.base_price,
      showPrice: product.show_price,
      imageUrl: primaryImage ?? "/images/cat-tools.jpg",
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  const specPreview = Object.entries(product.specs ?? {}).slice(0, 2);

  return (
    <div className="group bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[4/3] bg-slate-100 overflow-hidden block"
      >
        {primaryImage ? (
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary-50 via-white to-slate-100 p-4 flex flex-col justify-end">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary-800">
              {product.brand?.name ?? "Genuine"} &bull; {product.sku ?? ""}
            </p>
            {specPreview.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {specPreview.map(([k, v]) => (
                  <span
                    key={k}
                    className="text-[10px] bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded"
                  >
                    {k}: {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              product.in_stock
                ? "bg-emerald-100 text-emerald-800"
                : "bg-red-100 text-red-700"
            }`}
          >
            {product.in_stock ? t("inStock") : t("outOfStock")}
          </span>
          {product.is_new && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
              New
            </span>
          )}
          {product.is_bestseller && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
              Best Seller
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setQuickViewOpen(true);
          }}
          aria-label={`Quick view ${product.name}`}
          className="absolute bottom-2.5 right-2.5 p-2 rounded-lg bg-white/90 backdrop-blur-sm text-slate-700 hover:text-primary-800 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Eye className="w-4 h-4" />
        </button>
      </Link>
      {quickViewOpen && (
        <QuickViewModal
          product={product}
          whatsappNumber={whatsappNumber}
          onClose={() => setQuickViewOpen(false)}
        />
      )}

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
          <span className="truncate">{product.brand?.name ?? "Genuine"}</span>
          <span className="truncate text-primary-700 font-medium">
            {product.category?.name}
          </span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="font-heading font-semibold text-slate-900 hover:text-primary-800 text-sm sm:text-base line-clamp-2 mb-2"
        >
          {displayName}
        </Link>

        <div className="mt-auto pt-2">
          <div className="mb-3">
            {product.show_price && product.base_price != null ? (
              <span className="text-lg font-bold text-primary-900">
                ₹{product.base_price.toLocaleString("en-IN")}
              </span>
            ) : (
              <span className="inline-block text-sm font-semibold text-accent-600 bg-accent-50 px-2.5 py-0.5 rounded">
                {t("askPrice")}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center justify-center gap-1.5 bg-primary-800 hover:bg-primary-900 text-white text-xs font-semibold py-2 px-2.5 rounded-lg transition-colors"
            >
              {added ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ClipboardPlus className="w-3.5 h-3.5" />
                  <span>Quote Cart</span>
                </>
              )}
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
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 px-2.5 rounded-lg transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
