"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { useLanguage } from "@/components/providers/AppProviders";
import type { HeroBanner } from "@/types/database";

export function HeroCarousel({
  banners,
  shopName,
  timings,
  phone,
}: {
  banners: HeroBanner[];
  shopName: string;
  timings: string;
  phone: string;
}) {
  const { locale } = useLanguage();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(id);
  }, [banners.length]);

  const current = banners[index] ?? banners[0];
  if (!current) return null;

  const title =
    locale === "hi" && current.titleHi ? current.titleHi : current.title;
  const subtitle =
    locale === "hi" && current.subtitleHi
      ? current.subtitleHi
      : current.subtitle;
  const ctaText =
    locale === "hi" && current.ctaTextHi ? current.ctaTextHi : current.ctaText;

  return (
    <section className="relative bg-gradient-to-br from-primary-900 via-primary-800 to-slate-900 text-white overflow-hidden">
      {/* Decorative modern mesh glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-accent-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-primary-500/25 blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 text-accent-400 text-xs font-semibold px-3.5 py-1.5 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {shopName} • {timings}
            </span>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">
            {title}
          </h1>

          <p className="text-slate-200 text-base sm:text-lg max-w-xl leading-relaxed">
            {subtitle}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={current.ctaHref || "/catalogue"}
              className="inline-flex items-center gap-2 bg-accent-500 hover:bg-accent-600 text-white font-semibold px-6 py-3.5 rounded-xl shadow-lg shadow-accent-500/25 transition-all hover:-translate-y-0.5"
            >
              <span>{ctaText || "Browse Catalogue"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-semibold px-5 py-3.5 rounded-xl border border-white/20 transition-colors"
            >
              <Phone className="w-4 h-4 text-accent-400" />
              <span>Call {phone}</span>
            </a>
          </div>

          {/* Glassmorphic Trust Pills */}
          <div className="grid grid-cols-3 gap-3 pt-3 max-w-lg">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-3">
              <p className="font-heading font-bold text-lg text-white">18+</p>
              <p className="text-[11px] text-slate-300">Top Brands</p>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-3">
              <p className="font-heading font-bold text-lg text-accent-400">
                100%
              </p>
              <p className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> GST Billing
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-3">
              <p className="font-heading font-bold text-lg text-white">Fast</p>
              <p className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                <Truck className="w-3 h-3" /> Site Delivery
              </p>
            </div>
          </div>
        </div>

        {/* Visual Showcase */}
        <div className="relative">
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden shadow-2xl border border-white/15 bg-primary-900">
            <Image
              src={current.imageUrl || "/images/hero-hardware.svg"}
              alt={current.title}
              fill
              priority
              className="object-cover transition-opacity duration-500"
            />
          </div>

          {banners.length > 1 && (
            <div className="flex items-center justify-between mt-4">
              <div className="flex gap-2">
                {banners.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Slide ${i + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      i === index ? "w-8 bg-accent-500" : "w-2 bg-white/40"
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setIndex((i) => (i - 1 + banners.length) % banners.length)
                  }
                  aria-label="Previous slide"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i + 1) % banners.length)}
                  aria-label="Next slide"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
