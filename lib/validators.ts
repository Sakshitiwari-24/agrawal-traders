import { z } from "zod";

export const enquirySchema = z.object({
  customer_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,15}$/, "Enter a valid phone / WhatsApp number"),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  customer_type: z.enum(["Homeowner", "Contractor", "Plumber", "Builder"]).default("Homeowner"),
  message: z.string().trim().max(1500).optional().or(z.literal("")),
  source: z.enum(["cart", "contact"]).default("contact"),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid().optional().nullable(),
        variant_id: z.string().uuid().optional().nullable(),
        product_name: z.string().min(1),
        variant_label: z.string().optional().nullable(),
        quantity: z.number().int().min(1).max(10000),
      })
    )
    .optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(200),
  name_hi: z.string().trim().max(200).optional().nullable(),
  slug: z.string().trim().min(2).max(200),
  sku: z.string().trim().max(80).optional().nullable(),
  category_id: z.string().uuid(),
  brand_id: z.string().uuid().optional().nullable(),
  description: z.string().trim().max(3000).optional().nullable(),
  description_hi: z.string().trim().max(3000).optional().nullable(),
  specs: z.record(z.string()).default({}),
  base_price: z.number().nonnegative().optional().nullable(),
  show_price: z.boolean().default(true),
  in_stock: z.boolean().default(true),
  is_featured: z.boolean().default(false),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  name_hi: z.string().trim().max(120).optional().nullable(),
  slug: z.string().trim().min(2).max(120),
  parent_id: z.string().uuid().optional().nullable(),
  image_url: z.string().trim().optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  sort_order: z.number().int().default(0),
});

export const brandSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120),
  logo_url: z.string().trim().optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  is_featured: z.boolean().default(false),
});
