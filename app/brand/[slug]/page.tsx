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
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const brands = await getBrands();
  const brand = brands.find((b) => b.slug === slug);
  if (!brand) return { title: "Brand Not Found" };
  return {
    title: `${brand.name} Products`,
    description: brand.description ?? `Authorized ${brand.name} dealer.`,
  };
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [products, categories, brands, settings] = await Promise.all([
    getProducts(),
    getCategories(),
    getBrands(),
    getShopSettings(),
  ]);

  const brand = brands.find((b) => b.slug === slug);
  if (!brand) notFound();

  return (
    <CatalogueClient
      products={products}
      categories={categories}
      brands={brands}
      whatsappNumber={settings.whatsapp_number}
      initialBrand={brand.slug}
      pageTitle={`${brand.name} Products`}
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Brands", href: "/brands" },
        { label: brand.name },
      ]}
    />
  );
}
