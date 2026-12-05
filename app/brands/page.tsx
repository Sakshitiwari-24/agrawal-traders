import type { Metadata } from "next";
import Link from "next/link";
import { getBrandCategories, getBrands, getCategories } from "@/lib/data";

export const metadata: Metadata = {
  title: "Authorized Brands",
  description:
    "Explore genuine hardware, plumbing, electrical, and sanitaryware brands we stock.",
};

export default async function BrandsPage() {
  const [brands, categories, brandCategories] = await Promise.all([
    getBrands(),
    getCategories(),
    getBrandCategories(),
  ]);

  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="font-heading text-3xl font-bold text-slate-900 mb-2">
        Authorized &amp; Trusted Brands
      </h1>
      <p className="text-slate-600 mb-8 max-w-2xl">
        Browse by brand and jump straight to the categories they manufacture.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {brands.map((brand) => {
          const linkedCats = brandCategories
            .filter((bc) => bc.brand_id === brand.id)
            .map((bc) => catMap[bc.category_id])
            .filter(Boolean);

          return (
            <div
              key={brand.id}
              className="bg-white border border-slate-200 hover:border-primary-600 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div>
                <Link
                  href={`/brand/${brand.slug}`}
                  className="font-heading text-xl font-bold text-primary-900 hover:text-accent-600"
                >
                  {brand.name}
                </Link>
                <p className="text-sm text-slate-600 mt-1.5">
                  {brand.description || "Genuine products available in stock."}
                </p>
                {linkedCats.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {linkedCats.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/brand/${brand.slug}/${cat.slug}`}
                        className="text-xs bg-slate-100 hover:bg-primary-50 text-slate-700 hover:text-primary-800 px-2.5 py-1 rounded-md font-medium"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <Link
                href={`/brand/${brand.slug}`}
                className="text-sm font-semibold text-accent-600 hover:underline"
              >
                Browse all {brand.name} →
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
