"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FolderTree, Package, Tag } from "lucide-react";
import { BrandsTab } from "@/components/admin/inventory/BrandsTab";
import { CategoriesTab } from "@/components/admin/inventory/CategoriesTab";
import { ProductsTab } from "@/components/admin/inventory/ProductsTab";
import { Button } from "@/components/ui/primitives";

type InventoryTab = "products" | "brands" | "categories";

const TABS: { id: InventoryTab; label: string; icon: React.ElementType }[] = [
  { id: "products", label: "Products", icon: Package },
  { id: "brands", label: "Brands", icon: Tag },
  { id: "categories", label: "Categories", icon: FolderTree },
];

function InventoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab")?.toLowerCase();
  const activeTab: InventoryTab =
    rawTab === "brands" || rawTab === "categories" ? rawTab : "products";

  const setTab = (tab: InventoryTab) => {
    router.replace(`/admin/inventory?tab=${tab}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Inventory Management
          </h1>
          <p className="text-xs text-slate-500">
            Manage products, brands, and categories from one unified workspace
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1 self-start">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <Button
                key={t.id}
                type="button"
                size="sm"
                variant={active ? "primary" : "ghost"}
                onClick={() => setTab(t.id)}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </Button>
            );
          })}
        </div>
      </div>

      {activeTab === "products" && (
        <ProductsTab onSwitchTab={(tab) => setTab(tab)} />
      )}
      {activeTab === "brands" && <BrandsTab />}
      {activeTab === "categories" && <CategoriesTab />}
    </div>
  );
}

export default function AdminInventoryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500">
          Loading inventory...
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}
