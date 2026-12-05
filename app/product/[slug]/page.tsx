import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { getProductBySlug, getProducts, getShopSettings } from "@/lib/data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.name,
    description:
      product.description ?? `Enquire about ${product.name} at Agrawal Traders.`,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, allProducts, settings] = await Promise.all([
    getProductBySlug(slug),
    getProducts(),
    getShopSettings(),
  ]);

  if (!product) notFound();

  const relatedProducts = allProducts
    .filter((p) => p.id !== product.id && p.category_id === product.category_id)
    .slice(0, 4);

  const catSlug = product.category?.slug ?? "";
  const boughtTogether = allProducts
    .filter((p) => {
      if (p.id === product.id) return false;
      if (catSlug.includes("pipe")) return p.category?.slug === "pipe-fittings";
      if (catSlug.includes("tile")) return p.category?.slug === "tile-adhesive-grout";
      return p.brand_id === product.brand_id && p.category_id !== product.category_id;
    })
    .slice(0, 4);

  return (
    <ProductDetailClient
      product={product}
      whatsappNumber={settings.whatsapp_number}
      relatedProducts={relatedProducts}
      boughtTogether={boughtTogether}
    />
  );
}
