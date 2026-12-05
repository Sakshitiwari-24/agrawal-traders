import { SHOP_CONFIG } from "@/config/shop";
import {
  FALLBACK_ATTRIBUTES,
  FALLBACK_BRANDS,
  FALLBACK_BRAND_CATEGORIES,
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
  FALLBACK_UNITS,
} from "@/lib/fallback-catalog";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type {
  Attribute,
  Brand,
  BrandCategory,
  Category,
  Product,
  ShopSettings,
  Unit,
} from "@/types/database";

const now = "2026-01-01T00:00:00.000Z";

export async function getShopSettings(): Promise<ShopSettings> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (data) return data as ShopSettings;
    } catch {
      // Fallback
    }
  }
  return {
    id: "default",
    shop_name: SHOP_CONFIG.shopName,
    shop_name_hi: SHOP_CONFIG.shopNameHi,
    address: SHOP_CONFIG.address,
    address_hi: SHOP_CONFIG.addressHi,
    phone: SHOP_CONFIG.phone,
    whatsapp_number: SHOP_CONFIG.whatsappNumber,
    email: SHOP_CONFIG.email,
    timings: SHOP_CONFIG.timings,
    timings_hi: SHOP_CONFIG.timingsHi,
    gst_no: SHOP_CONFIG.gstNo,
    map_embed_url: SHOP_CONFIG.googleMapEmbedUrl,
    global_price_mode: "ask",
    price_disclaimer: "Contact us on WhatsApp or call for today's best rates.",
    hero_banners: [...SHOP_CONFIG.heroBanners],
    updated_at: now,
  };
}

export async function getCategories(): Promise<Category[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("categories")
        .select("*")
        .order("sort_order", { ascending: true });
      if (data && data.length > 0) return data as Category[];
    } catch {
      // Fallback
    }
  }
  return FALLBACK_CATEGORIES;
}

export async function getBrands(): Promise<Brand[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("brands")
        .select("*")
        .order("name", { ascending: true });
      if (data && data.length > 0) return data as Brand[];
    } catch {
      // Fallback
    }
  }
  return FALLBACK_BRANDS;
}

export async function getBrandCategories(): Promise<BrandCategory[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from("brand_categories").select("*");
      if (data && data.length > 0) return data as BrandCategory[];
    } catch {
      // Fallback
    }
  }
  return FALLBACK_BRAND_CATEGORIES;
}

export async function getUnits(): Promise<Unit[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from("units").select("*");
      if (data && data.length > 0) return data as Unit[];
    } catch {
      // Fallback
    }
  }
  return FALLBACK_UNITS;
}

export async function getAttributes(): Promise<Attribute[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("attributes")
        .select("*")
        .order("sort_order", { ascending: true });
      if (data && data.length > 0) return data as Attribute[];
    } catch {
      // Fallback
    }
  }
  return FALLBACK_ATTRIBUTES;
}

export function getDescendantCategoryIds(
  categories: Category[],
  rootId: string
): string[] {
  const result = [rootId];
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const cat of categories) {
      if (cat.parent_id === current && !result.includes(cat.id)) {
        result.push(cat.id);
        queue.push(cat.id);
      }
    }
  }
  return result;
}

export async function getProducts(options?: {
  featured?: boolean;
  search?: string;
  limit?: number;
}): Promise<Product[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      let query = supabase
        .from("products")
        .select(
          `*, category:categories(*), brand:brands(*), unit:units(*), images:product_images(*), variants:product_variants(*), attribute_values:attribute_values(*, attribute:attributes(*))`
        );

      if (options?.featured) query = query.eq("is_featured", true);
      if (options?.search) {
        query = query.or(
          `name.ilike.%${options.search}%,sku.ilike.%${options.search}%,description.ilike.%${options.search}%`
        );
      }
      if (options?.limit) query = query.limit(options.limit);

      const { data } = await query.order("popularity_score", { ascending: false });
      if (data && data.length > 0) return data as Product[];
    } catch {
      // Fallback
    }
  }

  let list = [...FALLBACK_PRODUCTS];
  if (options?.featured) {
    // Pick featured products with images not already used in the 6 main department cards
    const deptImages = new Set([
      "/images/cat-pipes.jpg",
      "/images/cat-tiles.jpg",
      "/images/cat-sanitaryware.jpg",
      "/images/cat-taps.jpg",
      "/images/cat-tanks.jpg",
      "/images/cat-tools.jpg",
    ]);
    const seenImages = new Set<string>();
    list = list.filter((p) => {
      if (!p.is_featured) return false;
      const img = p.images?.[0]?.image_url ?? "";
      if (deptImages.has(img) || seenImages.has(img)) return false;
      seenImages.add(img);
      return true;
    });
  }
  if (options?.search) {
    const tokens = options.search.toLowerCase().split(/\s+/).filter(Boolean);
    list = list.filter((p) => {
      const haystack = `${p.name} ${p.sku ?? ""} ${p.brand?.name ?? ""} ${
        p.category?.name ?? ""
      } ${Object.values(p.specs ?? {}).join(" ")}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }
  if (options?.limit) list = list.slice(0, options.limit);
  return list;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("products")
        .select(
          `*, category:categories(*), brand:brands(*), unit:units(*), images:product_images(*), variants:product_variants(*), attribute_values:attribute_values(*, attribute:attributes(*))`
        )
        .eq("slug", slug)
        .maybeSingle();
      if (data) return data as Product;
    } catch {
      // Fallback
    }
  }
  return FALLBACK_PRODUCTS.find((p) => p.slug === slug) ?? null;
}
