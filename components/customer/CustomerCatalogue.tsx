"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardList, ClipboardPlus, Package, Search } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

export const ENQUIRY_STORAGE_KEY = "at_customer_enquiry_list";

export interface CustomerProduct {
  id: string;
  name: string;
  sku: string;
  unit: string;
  sellingPrice: number;
  gstPercent: number;
  imageUrl: string | null;
  description: string | null;
  inStock: boolean;
  categoryId: string;
  brandId: string | null;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
}

export interface StoredEnquiryItem {
  productId: string;
  productName: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string | null;
}

export function readEnquiryBasket(): StoredEnquiryItem[] {
  try {
    const raw = localStorage.getItem(ENQUIRY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEnquiryBasket(items: StoredEnquiryItem[]) {
  try {
    localStorage.setItem(ENQUIRY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function CustomerCatalogue() {
  const { toast } = useToast();
  const [products, setProducts] = useState<CustomerProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("");
  const [basketCount, setBasketCount] = useState(0);

  useEffect(() => {
    setLoading(true);
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => setProducts(d.products ?? []))
      .finally(() => setLoading(false));

    setBasketCount(readEnquiryBasket().length);
  }, []);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.category?.name).filter(Boolean))
      ).sort(),
    [products]
  );

  const brands = useMemo(
    () =>
      Array.from(
        new Set(
          products.map((p) => p.brand?.name).filter((x): x is string => Boolean(x))
        )
      ).sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== "ALL" && p.category?.name !== catFilter) return false;
      if (brandFilter && p.brand?.name !== brandFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !(p.brand?.name && p.brand.name.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [products, query, catFilter, brandFilter]);

  const handleAddToEnquiry = (p: CustomerProduct) => {
    const current = readEnquiryBasket();
    const existing = current.find((i) => i.productId === p.id);
    const next = existing
      ? current.map((i) =>
          i.productId === p.id ? { ...i, quantity: i.quantity + 1 } : i
        )
      : [
          ...current,
          {
            productId: p.id,
            productName: p.name,
            unit: p.unit,
            unitPrice: p.sellingPrice,
            quantity: 1,
            imageUrl: p.imageUrl,
          },
        ];
    saveEnquiryBasket(next);
    setBasketCount(next.length);
    toast(`Added "${p.name}" to enquiry list`, "success");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-slate-900">
            Product Catalogue
          </h2>
          <p className="text-xs text-slate-500">
            Browse hardware &amp; sanitaryware availability and add items to your enquiry list.
          </p>
        </div>
        <Link href="/customer/enquiries">
          <Button variant="accent">
            <ClipboardList className="w-4 h-4" />
            <span>My Enquiries ({basketCount})</span>
          </Button>
        </Link>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant={catFilter === "ALL" ? "primary" : "outline"}
          onClick={() => setCatFilter("ALL")}
        >
          All Categories
        </Button>
        {categories.map((c) => (
          <Button
            key={c}
            size="sm"
            variant={catFilter === c ? "primary" : "outline"}
            onClick={() => setCatFilter(c)}
          >
            {c}
          </Button>
        ))}
      </div>

      {/* Search & Brand Filter */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pipes, taps, basins, tiles, SKU..."
              className="pl-9"
            />
          </div>
          <Select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Product Cards Grid */}
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">
          Loading catalogue...
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-500">
            No products match your filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => (
            <Card
              key={p.id}
              className="overflow-hidden flex flex-col justify-between hover:border-primary-400 transition-colors"
            >
              <Link href={`/customer/product/${p.id}`} className="block">
                <div className="aspect-[4/3] bg-slate-100 border-b border-slate-100 flex items-center justify-center overflow-hidden">
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-10 h-10 text-slate-300" />
                  )}
                </div>
              </Link>
              <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-primary-700">
                      {p.brand?.name ?? p.category?.name}
                    </span>
                    <Badge variant={p.inStock ? "success" : "danger"}>
                      {p.inStock ? "In stock" : "Out of stock"}
                    </Badge>
                  </div>
                  <Link
                    href={`/customer/product/${p.id}`}
                    className="font-heading font-semibold text-sm text-slate-900 hover:text-primary-800 line-clamp-2 block"
                  >
                    {p.name}
                  </Link>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {p.category?.name} • {p.sku}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-primary-900 text-base">
                      {formatINR(p.sellingPrice)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      per {p.unit} (+{p.gstPercent}% GST)
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => handleAddToEnquiry(p)}
                  >
                    <ClipboardPlus className="w-3.5 h-3.5" />
                    <span>Enquire</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
