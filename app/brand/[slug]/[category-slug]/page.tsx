import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogueClient } from "@/components/storefront/CatalogueClient";
import {
  getBrands,
  getCategories,
  getProducts,
  getShopSettings,
} from "@/lib/data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; "category-slug": string }>;
}): Promise<Metadata> {
  const { slug, "category-slug": catSlug } = await params;
  const [brands, categories] = await Promise.all([getBrands(), getCategories()]);
  const brand = brands.find((b) => b.slug === slug);
  const cat = categories.find((c) => c.slug === catSlug);
  if (!brand || !cat) return { title: "Not Found" };
  return {
    title: `${brand.name} ${cat.name}`,
    description: `Shop ${brand.name} ${cat.name} at Agrawal Traders.`,
  };
}

export default async function BrandCategoryPage({
  params,
}: {
  params: Promise<{ slug: string; "category-slug": string }>;
}) {
  const { slug, "category-slug": catSlug } = await params;
  const [products, categories, brands, settings] = await Promise.all([
    getProducts(),
    getCategories(),
    getBrands(),
    getShopSettings(),
  ]);

  const brand = brands.find((b) => b.slug === slug);
  const cat = categories.find((c) => c.slug === catSlug);
  if (!brand || !cat) notFound();

  return (
    <CatalogueClient
      products={products}
      categories={categories}
      brands={brands}
      whatsappNumber={settings.whatsapp_number}
      initialBrand={brand.slug}
      initialCategory={cat.slug}
      pageTitle={`${brand.name} — ${cat.name}`}
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Brands", href: "/brands" },
        { label: brand.name, href: `/brand/${brand.slug}` },
        { label: cat.name },
      ]}
    />
  );
}
