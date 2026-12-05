export type EnquiryStatus = "New" | "Contacted" | "Quoted" | "Closed";
export type CustomerType = "Homeowner" | "Contractor" | "Plumber" | "Builder";
export type PriceMode = "inherit" | "show" | "ask";
export type GlobalPriceMode = "show" | "ask";

export interface Category {
  id: string;
  name: string;
  name_hi: string | null;
  slug: string;
  parent_id: string | null;
  image_url: string | null;
  description: string | null;
  sort_order: number;
  created_at: string;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  is_featured: boolean;
  created_at: string;
}

export interface BrandCategory {
  brand_id: string;
  category_id: string;
}

export interface Unit {
  id: string;
  name: string;
  short_label: string;
  slug: string;
}

export interface Attribute {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  input_type: "select" | "text" | "number";
  unit: string | null;
  is_filterable: boolean;
  sort_order: number;
}

export interface AttributeValue {
  id: string;
  product_id: string;
  attribute_id: string;
  value: string;
  attribute?: Attribute;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  label: string;
  sku: string | null;
  mrp: number | null;
  selling_price: number | null;
  price: number | null; // backward-compatible alias
  in_stock: boolean;
  sort_order: number;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: string;
  name: string;
  name_hi: string | null;
  slug: string;
  sku: string | null;
  category_id: string;
  brand_id: string | null;
  unit_id: string | null;
  description: string | null;
  description_hi: string | null;
  specs: Record<string, string>;
  mrp: number | null;
  selling_price: number | null;
  base_price: number | null; // backward-compatible alias
  price_mode: PriceMode;
  show_price: boolean;
  in_stock: boolean;
  is_featured: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  popularity_score: number;
  is_placeholder_image: boolean;
  bought_together_ids: string[];
  created_at: string;
  updated_at: string;
  // Joined relations
  category?: Category;
  brand?: Brand | null;
  unit?: Unit | null;
  variants?: ProductVariant[];
  images?: ProductImage[];
  attribute_values?: AttributeValue[];
}

export interface Enquiry {
  id: string;
  customer_name: string;
  phone: string;
  email: string | null;
  customer_type: CustomerType;
  message: string | null;
  status: EnquiryStatus;
  source: "cart" | "contact";
  created_at: string;
  items?: EnquiryItem[];
}

export interface EnquiryItem {
  id: string;
  enquiry_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_label: string | null;
  unit_label: string | null;
  quantity: number;
}

export interface BulkEnquiry {
  id: string;
  name: string;
  firm_name: string | null;
  phone: string;
  project_type: string;
  location: string;
  required_items: string;
  expected_date: string | null;
  boq_file_url: string | null;
  status: EnquiryStatus;
  created_at: string;
}

export interface AdminUser {
  id: string;
  email: string;
  role: "owner" | "staff";
  created_at: string;
}

export interface HeroBanner {
  id: string;
  title: string;
  titleHi?: string;
  subtitle: string;
  subtitleHi?: string;
  ctaText: string;
  ctaTextHi?: string;
  ctaHref: string;
  imageUrl: string;
}

export interface ShopSettings {
  id: string;
  shop_name: string;
  shop_name_hi: string | null;
  address: string;
  address_hi: string | null;
  phone: string;
  whatsapp_number: string;
  email: string | null;
  timings: string;
  timings_hi: string | null;
  gst_no: string | null;
  map_embed_url: string | null;
  global_price_mode: GlobalPriceMode;
  price_disclaimer: string;
  hero_banners: HeroBanner[];
  updated_at: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  variantId?: string;
  variantLabel?: string;
  unitLabel: string;
  mrp: number | null;
  price: number | null;
  showPrice: boolean;
  imageUrl: string;
  quantity: number;
}
