import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { HeroCarousel } from "@/components/storefront/HeroCarousel";
import { MaterialCalculator } from "@/components/storefront/MaterialCalculator";
import {
  getBrands,
  getCategories,
  getShopSettings,
} from "@/lib/data";

export default async function HomePage() {
  const [settings, categories, brands] = await Promise.all([
    getShopSettings(),
    getCategories(),
    getBrands(),
  ]);

  const banners =
    settings.hero_banners && settings.hero_banners.length > 0
      ? settings.hero_banners
      : [...SHOP_CONFIG.heroBanners];
  const mainCategories = categories.filter((c) => c.parent_id === null);
  const featuredBrands = brands.filter((b) => b.is_featured).slice(0, 12);

  return (
    <div className="space-y-14">
      {/* Interactive Hero Carousel with Glassmorphic Trust Pills */}
      <HeroCarousel
        banners={banners}
        shopName={settings.shop_name}
        timings={settings.timings}
        phone={settings.phone}
      />

      {/* Category Grid */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
              Shop by Department
            </h2>
            <p className="text-sm text-slate-600">
              6 main hardware &amp; sanitaryware departments
            </p>
          </div>
          <Link
            href="/catalogue"
            className="text-sm font-semibold text-primary-800 hover:text-accent-600 inline-flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {mainCategories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="group bg-white border border-slate-200 hover:border-primary-600 hover:shadow-md rounded-xl overflow-hidden transition-all flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                <Image
                  src={cat.image_url || "/images/cat-tools.jpg"}
                  alt={cat.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3 text-center">
                <span className="font-heading text-sm font-semibold text-slate-800">
                  {cat.name}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Brand Strip */}
      <section className="bg-white border-y border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900">
              Authorized &amp; Trusted Brands
            </h2>
            <Link
              href="/brands"
              className="text-sm font-semibold text-primary-800 hover:underline"
            >
              All Brands →
            </Link>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {featuredBrands.map((brand) => (
              <Link
                key={brand.id}
                href={`/brand/${brand.slug}`}
                className="border border-slate-200 hover:border-primary-600 rounded-xl py-3.5 px-3 text-center font-heading font-semibold text-sm text-slate-800 bg-slate-50 hover:bg-white transition-colors"
              >
                {brand.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Material Estimator */}
      <MaterialCalculator whatsappNumber={settings.whatsapp_number} />

      {/* Location Map */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-3 shadow-sm">
          <div className="p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <h2 className="font-heading text-2xl font-bold text-slate-900">
              Visit Our Store
            </h2>
            <p className="text-sm text-slate-600 flex items-start gap-2">
              <MapPin className="w-4 h-4 text-accent-500 shrink-0 mt-1" />
              <span>{settings.address}</span>
            </p>
            <p className="text-sm text-slate-600">
              <strong>Timings:</strong> {settings.timings}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={`tel:${settings.phone}`}
                className="bg-primary-800 hover:bg-primary-900 text-white text-sm font-semibold px-4 py-2.5 rounded-lg"
              >
                Call {settings.phone}
              </a>
              <Link
                href="/contact"
                className="border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold px-4 py-2.5 rounded-lg"
              >
                Contact Form
              </Link>
            </div>
          </div>
          <div className="lg:col-span-2 min-h-[280px] bg-slate-100">
            <iframe
              title="Shop Location Map"
              src={settings.map_embed_url || SHOP_CONFIG.googleMapEmbedUrl}
              className="w-full h-full min-h-[280px] border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
