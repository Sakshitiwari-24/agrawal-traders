"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ClipboardPlus, MessageCircle, Minus, Plus } from "lucide-react";
import { useCart, useLanguage } from "@/components/providers/AppProviders";
import { ProductCard } from "@/components/storefront/ProductCard";
import { TileCalculatorWidget } from "@/components/storefront/TileCalculatorWidget";
import { buildWhatsAppProductUrl } from "@/lib/whatsapp";
import type { Product } from "@/types/database";

export function ProductDetailClient({
  product,
  whatsappNumber,
  relatedProducts = [],
  boughtTogether = [],
}: {
  product: Product;
  whatsappNumber: string;
  relatedProducts?: Product[];
  boughtTogether?: Product[];
}) {
  const { locale, t } = useLanguage();
  const { addItem } = useCart();

  const images =
    product.images && product.images.length > 0
      ? product.images
      : [
          {
            id: "default",
            product_id: product.id,
            image_url: "/images/placeholder-hardware.svg",
            alt_text: product.name,
            is_primary: true,
            sort_order: 0,
          },
        ];

  const variants = product.variants ?? [];
  const [selectedImage, setSelectedImage] = useState(images[0].image_url);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    variants[0]?.id
  );
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId);
  const activePrice = selectedVariant?.price ?? product.base_price;
  const activeStock = selectedVariant ? selectedVariant.in_stock : product.in_stock;
  const activeSku = selectedVariant?.sku ?? product.sku;

  const displayName =
    locale === "hi" && product.name_hi ? product.name_hi : product.name;
  const displayDesc =
    locale === "hi" && product.description_hi
      ? product.description_hi
      : product.description;

  const handleAddToCart = () => {
    addItem(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        variantId: selectedVariant?.id,
        variantLabel: selectedVariant?.label,
        unitLabel: product.unit?.short_label ?? "pc",
        mrp: selectedVariant?.mrp ?? product.mrp,
        price: activePrice,
        showPrice: product.show_price,
        imageUrl: selectedImage,
      },
      quantity
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const whatsappUrl = buildWhatsAppProductUrl(
    whatsappNumber,
    product.name,
    selectedVariant?.label,
    activeSku
  );

  const specEntries = Object.entries(product.specs ?? {});

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <nav className="text-xs text-slate-500 mb-6 flex items-center gap-2">
        <Link href="/" className="hover:text-primary-800">
          Home
        </Link>
        <span>/</span>
        <Link href="/catalogue" className="hover:text-primary-800">
          Catalogue
        </Link>
        {product.category && (
          <>
            <span>/</span>
            <Link
              href={`/catalogue?category=${product.category.slug}`}
              className="hover:text-primary-800"
            >
              {product.category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="relative aspect-[4/3] bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <Image
              src={selectedImage}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-4"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.image_url)}
                  className={`relative w-20 h-20 rounded-lg border overflow-hidden shrink-0 ${
                    selectedImage === img.image_url
                      ? "border-primary-800 ring-2 ring-primary-500"
                      : "border-slate-200"
                  }`}
                >
                  <Image
                    src={img.image_url}
                    alt={img.alt_text ?? product.name}
                    fill
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {product.brand && (
              <span className="text-xs font-semibold uppercase tracking-wider bg-primary-50 text-primary-800 px-2.5 py-1 rounded">
                {product.brand.name}
              </span>
            )}
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded ${
                activeStock
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {activeStock ? t("inStock") : t("outOfStock")}
            </span>
            {activeSku && (
              <span className="text-xs text-slate-500">SKU: {activeSku}</span>
            )}
          </div>

          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
            {displayName}
          </h1>

          <div>
            {product.show_price && activePrice != null ? (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-primary-900">
                  ₹{activePrice.toLocaleString("en-IN")}
                </span>
                <span className="text-xs text-slate-500">(Incl. / Excl. GST as applicable)</span>
              </div>
            ) : (
              <div className="inline-block bg-accent-50 border border-accent-200 text-accent-700 font-semibold px-4 py-2 rounded-lg">
                {t("askPrice")} — Contact on WhatsApp for today&apos;s rate
              </div>
            )}
          </div>

          {displayDesc && (
            <p className="text-slate-600 leading-relaxed">{displayDesc}</p>
          )}

          {/* Variants */}
          {variants.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-2">
                Select Size / Variant
              </label>
              <div className="flex flex-wrap gap-2">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      selectedVariantId === v.id
                        ? "bg-primary-800 text-white border-primary-800"
                        : "bg-white text-slate-700 border-slate-300 hover:border-primary-600"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity + CTAs */}
          <div className="pt-2 space-y-3">
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-slate-700">
                Qty ({product.unit?.short_label ?? "pc"}):
              </span>
              <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-slate-600 hover:bg-slate-100"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 font-semibold text-sm">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2 text-slate-600 hover:bg-slate-100"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleAddToCart}
                className="inline-flex items-center justify-center gap-2 bg-primary-800 hover:bg-primary-900 text-white font-semibold py-3 px-5 rounded-xl shadow-sm transition-colors"
              >
                {added ? (
                  <>
                    <Check className="w-5 h-5" />
                    <span>Added to Enquiry Cart</span>
                  </>
                ) : (
                  <>
                    <ClipboardPlus className="w-5 h-5" />
                    <span>{t("addToCart")}</span>
                  </>
                )}
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-5 rounded-xl shadow-sm transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                <span>{t("enquireWhatsApp")}</span>
              </a>
            </div>
          </div>

          {/* Specs Table */}
          {specEntries.length > 0 && (
            <div className="pt-4">
              <h2 className="font-heading font-semibold text-lg text-slate-900 mb-3">
                Technical Specifications
              </h2>
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <tbody>
                    {specEntries.map(([key, val], idx) => (
                      <tr
                        key={key}
                        className={idx % 2 === 0 ? "bg-slate-50" : "bg-white"}
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-600 w-2/5">
                          {key}
                        </td>
                        <td className="px-4 py-2.5 text-slate-900 font-medium">
                          {val}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Embedded Tile Calculator for Tile Products */}
      {(product.category?.slug?.includes("tile") ||
        Boolean(product.specs?.["Sq. Ft. Per Box"])) && (
        <div className="mt-12">
          <TileCalculatorWidget product={product} />
        </div>
      )}

      {/* Frequently Bought Together */}
      {boughtTogether.length > 0 && (
        <section className="mt-12">
          <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900 mb-5">
            Frequently Bought Together
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {boughtTogether.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                whatsappNumber={whatsappNumber}
              />
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-12">
          <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900 mb-5">
            Related Products
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                whatsappNumber={whatsappNumber}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
