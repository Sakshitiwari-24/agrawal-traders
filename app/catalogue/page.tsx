import type { Metadata } from "next";
import { CatalogueClient } from "@/components/storefront/CatalogueClient";
import {
  getBrands,
  getCategories,
  getProducts,
  getShopSettings,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Product Catalogue",
  description:
    "Browse hardware, power tools, CPVC/PVC pipes, paints, wash basins, commodes, taps, tiles, water tanks and geysers.",
};

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; brand?: string; q?: string }>;
}) {
  const params = await searchParams;
  const [products, categories, brands, settings] = await Promise.all([
    getProducts(),
    getCategories(),
    getBrands(),
    getShopSettings(),
  ]);

  return (
    <CatalogueClient
      products={products}
      categories={categories}
      brands={brands}
      whatsappNumber={settings.whatsapp_number}
      initialCategory={params.category ?? ""}
      initialBrand={params.brand ?? ""}
      initialQuery={params.q ?? ""}
    />
  );
}
