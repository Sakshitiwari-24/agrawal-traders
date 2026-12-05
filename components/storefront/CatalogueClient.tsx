"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/storefront/ProductCard";
import { useLanguage } from "@/components/providers/AppProviders";
import type { Brand, Category, Product } from "@/types/database";

const PAGE_SIZE = 12;

export function CatalogueClient({
  products,
  categories,
  brands,
  whatsappNumber,
  initialCategory = "",
  initialBrand = "",
  initialQuery = "",
  pageTitle,
  breadcrumbs,
}: {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  whatsappNumber: string;
  initialCategory?: string;
  initialBrand?: string;
  initialQuery?: string;
  pageTitle?: string;
  breadcrumbs?: { label: string; href?: string }[];
}) {
  const { locale, t } = useLanguage();
  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState(initialBrand);
  const [selectedSpecs, setSelectedSpecs] = useState<Record<string, string>>({});
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"relevance" | "popularity" | "newest" | "name">("relevance");
  const [page, setPage] = useState(1);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const parentCategories = categories.filter((c) => !c.parent_id);
  const subCategories = categories.filter((c) => c.parent_id);

  const matchesCategory = (p: Product, catSlug: string) => {
    if (!catSlug) return true;
    const catObj = categories.find((c) => c.slug === catSlug);
    if (!catObj) return true;
    if (!catObj.parent_id) {
      const childIds = categories
        .filter((c) => c.parent_id === catObj.id)
        .map((c) => c.id);
      return p.category_id === catObj.id || childIds.includes(p.category_id);
    }
    return p.category_id === catObj.id;
  };

  // Compute live counts for categories & brands
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of categories) {
      map[c.slug] = products.filter(
        (p) =>
          matchesCategory(p, c.slug) &&
          (!selectedBrand || p.brand?.slug === selectedBrand)
      ).length;
    }
    return map;
  }, [products, categories, selectedBrand]);

  const brandCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of brands) {
      map[b.slug] = products.filter(
        (p) =>
          p.brand?.slug === b.slug &&
          matchesCategory(p, selectedCategory)
      ).length;
    }
    return map;
  }, [products, brands, selectedCategory]);

  // Dynamic attribute facets derived from currently scoped products
  const dynamicFacets = useMemo(() => {
    const scoped = products.filter(
      (p) =>
        matchesCategory(p, selectedCategory) &&
        (!selectedBrand || p.brand?.slug === selectedBrand)
    );
    const facetMap: Record<string, Record<string, number>> = {};
    for (const p of scoped) {
      for (const [key, val] of Object.entries(p.specs ?? {})) {
        if (!val) continue;
        if (!facetMap[key]) facetMap[key] = {};
        facetMap[key][val] = (facetMap[key][val] ?? 0) + 1;
      }
    }
    return Object.entries(facetMap)
      .filter(([, values]) => Object.keys(values).length > 1)
      .slice(0, 5);
  }, [products, selectedCategory, selectedBrand]);

  const filtered = useMemo(() => {
    const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

    const list = products.filter((p) => {
      if (tokens.length > 0) {
        const hay = `${p.name} ${p.sku ?? ""} ${p.brand?.name ?? ""} ${
          p.category?.name ?? ""
        } ${Object.values(p.specs ?? {}).join(" ")}`.toLowerCase();
        if (!tokens.every((tok) => hay.includes(tok))) return false;
      }
      if (!matchesCategory(p, selectedCategory)) return false;
      if (selectedBrand && p.brand?.slug !== selectedBrand) return false;
      if (inStockOnly && !p.in_stock) return false;
      for (const [k, v] of Object.entries(selectedSpecs)) {
        if (v && p.specs?.[k] !== v) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "popularity") return b.popularity_score - a.popularity_score;
      if (sortBy === "newest") return Number(b.is_new) - Number(a.is_new);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return (
        Number(b.is_featured) - Number(a.is_featured) ||
        b.popularity_score - a.popularity_score
      );
    });
  }, [products, categories, search, selectedCategory, selectedBrand, selectedSpecs, inStockOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const clearAll = () => {
    setSearch("");
    setSelectedCategory(initialCategory);
    setSelectedBrand(initialBrand);
    setSelectedSpecs({});
    setInStockOnly(false);
    setPage(1);
  };

  const FilterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading font-bold text-slate-900 flex items-center gap-2">
          <Filter className="w-4 h-4 text-primary-800" />
          {t("filters")}
        </h2>
        <button
          type="button"
          onClick={clearAll}
          className="text-xs font-semibold text-accent-600 hover:underline"
        >
          {t("clearFilters")}
        </button>
      </div>

      {/* Category Filter with Counts */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          {t("category")}
        </label>
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setSelectedSpecs({});
            setPage(1);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Categories ({products.length})</option>
          {parentCategories.map((parent) => (
            <optgroup
              key={parent.id}
              label={locale === "hi" && parent.name_hi ? parent.name_hi : parent.name}
            >
              <option value={parent.slug}>
                All {parent.name} ({categoryCounts[parent.slug] ?? 0})
              </option>
              {subCategories
                .filter((sub) => sub.parent_id === parent.id)
                .map((sub) => (
                  <option key={sub.id} value={sub.slug}>
                    {locale === "hi" && sub.name_hi ? sub.name_hi : sub.name} (
                    {categoryCounts[sub.slug] ?? 0})
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Brand Filter with Counts */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          {t("brand")}
        </label>
        <select
          value={selectedBrand}
          onChange={(e) => {
            setSelectedBrand(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Brands</option>
          {brands
            .filter((b) => (brandCounts[b.slug] ?? 0) > 0 || b.slug === selectedBrand)
            .map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name} ({brandCounts[b.slug] ?? 0})
              </option>
            ))}
        </select>
      </div>

      {/* Dynamic Attribute Filters */}
      {dynamicFacets.map(([attrName, valuesObj]) => (
        <div key={attrName}>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            {attrName}
          </label>
          <select
            value={selectedSpecs[attrName] ?? ""}
            onChange={(e) => {
              setSelectedSpecs((prev) => ({
                ...prev,
                [attrName]: e.target.value,
              }));
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Any {attrName}</option>
            {Object.entries(valuesObj).map(([val, count]) => (
              <option key={val} value={val}>
                {val} ({count})
              </option>
            ))}
          </select>
        </div>
      ))}

      <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => {
            setInStockOnly(e.target.checked);
            setPage(1);
          }}
          className="rounded border-slate-300 text-primary-800 focus:ring-primary-500"
        />
        <span>In Stock Only</span>
      </label>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="text-xs text-slate-500 mb-4 flex flex-wrap items-center gap-2">
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={b.label}>
              {i > 0 && <span>/</span>}
              {b.href ? (
                <Link href={b.href} className="hover:text-primary-800">
                  {b.label}
                </Link>
              ) : (
                <span className="text-slate-800 font-medium">{b.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
            {pageTitle || t("catalogue")}
          </h1>
          <p className="text-sm text-slate-600">
            Showing {filtered.length} product{filtered.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search e.g. Astral 25mm CPVC..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label={t("sortBy")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="relevance">Relevance</option>
            <option value="popularity">Popularity</option>
            <option value="newest">Newest First</option>
            <option value="name">Name: A to Z</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800"
          >
            <SlidersHorizontal className="w-4 h-4 text-primary-800" />
            {t("filters")}
          </button>
        </div>
      </div>

      {/* Mobile Bottom-Sheet Filter Drawer */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/50 backdrop-blur-sm flex items-end"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="bg-white w-full rounded-t-2xl p-5 max-h-[82vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-heading font-bold text-slate-900">
                Filter Products
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="w-full bg-primary-800 text-white font-semibold py-3 rounded-xl text-sm"
            >
              Show {filtered.length} Results
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className="hidden lg:block bg-white border border-slate-200 rounded-xl p-5 h-fit sticky top-28">
          {FilterPanel}
        </aside>

        <div className="lg:col-span-3">
          {paginated.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-slate-600 mb-4">{t("noProductsFound")}</p>
              <button
                type="button"
                onClick={clearAll}
                className="bg-primary-800 text-white text-sm font-semibold px-4 py-2 rounded-lg"
              >
                {t("clearFilters")}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
              {paginated.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  whatsappNumber={whatsappNumber}
                />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-sm text-slate-600 px-2">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
