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
  const categories = await getCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return { title: "Category Not Found" };
  return {
    title: cat.name,
    description: cat.description ?? `Browse ${cat.name} at Agrawal Traders.`,
  };
}

export default async function CategoryPage({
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

  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const parent = cat.parent_id
    ? categories.find((c) => c.id === cat.parent_id)
    : null;

  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "Catalogue", href: "/catalogue" },
    ...(parent
      ? [{ label: parent.name, href: `/category/${parent.slug}` }]
      : []),
    { label: cat.name },
  ];

  return (
    <CatalogueClient
      products={products}
      categories={categories}
      brands={brands}
      whatsappNumber={settings.whatsapp_number}
      initialCategory={cat.slug}
      pageTitle={cat.name}
      breadcrumbs={breadcrumbs}
    />
  );
}
