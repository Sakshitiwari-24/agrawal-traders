"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  Globe,
  Menu,
  Phone,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { useCart, useLanguage } from "@/components/providers/AppProviders";
import type { ShopSettings } from "@/types/database";

interface SearchSuggestion {
  id: string;
  name: string;
  slug: string;
  category: string;
  brand: string;
}

export function Header({ settings }: { settings: ShopSettings }) {
  const { locale, toggleLocale, t } = useLanguage();
  const { totalItems } = useCart();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        setSuggestions(data.suggestions ?? []);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    if (query.trim()) {
      router.push(`/catalogue?q=${encodeURIComponent(query.trim())}`);
    } else {
      router.push("/catalogue");
    }
  };

  const shopName =
    locale === "hi" && settings.shop_name_hi
      ? settings.shop_name_hi
      : settings.shop_name;

  const navLinks = [
    { href: "/", label: t("home") },
    { href: "/catalogue", label: t("catalogue") },
    { href: "/brands", label: t("brands") },
    { href: "/tile-calculator", label: "Calculator" },
    { href: "/bulk-enquiry", label: "Bulk BOQ" },
    { href: "/contact", label: t("contact") },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      {/* Top Info Bar */}
      <div className="bg-primary-900 text-slate-100 text-xs py-1.5">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">
              {t("timingsLabel")}:{" "}
              {locale === "hi" && settings.timings_hi
                ? settings.timings_hi
                : settings.timings}
            </span>
            {settings.gst_no && (
              <span className="hidden md:inline text-slate-300">
                {t("gstLabel")}: {settings.gst_no}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4 ml-auto">
            <a
              href={`tel:${settings.phone}`}
              className="inline-flex items-center gap-1 hover:text-accent-400 transition-colors font-medium"
            >
              <Phone className="w-3.5 h-3.5 text-accent-400" />
              <span>{settings.phone}</span>
            </a>
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1 bg-primary-800 hover:bg-primary-700 px-2.5 py-0.5 rounded text-xs font-semibold border border-primary-700 transition-colors"
              aria-label="Toggle language between English and Hindi"
            >
              <Globe className="w-3.5 h-3.5 text-accent-400" />
              <span>{locale === "en" ? "हिंदी" : "English"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-10 h-10 rounded-lg bg-primary-800 text-white flex items-center justify-center shadow-sm">
            <Wrench className="w-5 h-5 text-accent-400" />
          </span>
          <div className="leading-tight">
            <span className="block font-heading font-bold text-base sm:text-lg text-primary-900">
              {shopName}
            </span>
            <span className="block text-[11px] text-slate-500">
              Hardware &amp; Sanitaryware
            </span>
          </div>
        </Link>

        {/* Search Bar (Desktop) */}
        <div ref={searchRef} className="relative flex-1 max-w-md hidden md:block">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="w-full pl-4 pr-10 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white transition-colors"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-primary-800"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-50">
              {suggestions.map((item) => (
                <Link
                  key={item.id}
                  href={`/products/${item.slug}`}
                  onClick={() => setShowSuggestions(false)}
                  className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-slate-50 border-b border-slate-100 last:border-0"
                >
                  <span className="font-medium text-slate-800 truncate">
                    {item.name}
                  </span>
                  <span className="text-xs text-slate-500 ml-2 shrink-0">
                    {item.brand || item.category}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-700">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hover:text-primary-800 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/enquiry-cart"
            className="relative inline-flex items-center gap-2 bg-accent-500 hover:bg-accent-600 text-white px-3.5 py-2 rounded-lg text-sm font-semibold shadow-sm transition-colors"
          >
            <ClipboardList className="w-4 h-4" />
            <span className="hidden sm:inline">{t("enquiryCart")}</span>
            {totalItems > 0 && (
              <span className="bg-primary-900 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {totalItems}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Search + Drawer */}
      <div className="md:hidden px-4 pb-3">
        <form onSubmit={handleSearchSubmit} className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="w-full pl-3.5 pr-10 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {mobileOpen && (
        <nav className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-primary-800"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
