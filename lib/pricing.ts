import type { GlobalPriceMode, Product, ProductVariant } from "@/types/database";

export interface ResolvedPrice {
  visible: boolean;
  mrp: number | null;
  sellingPrice: number | null;
  discountPercent: number | null;
}

export function resolveProductPrice(
  product: Product,
  globalPriceMode: GlobalPriceMode = "show",
  variant?: ProductVariant | null
): ResolvedPrice {
  const mrp = variant?.mrp ?? product.mrp ?? null;
  const sellingPrice =
    variant?.selling_price ??
    variant?.price ??
    product.selling_price ??
    product.base_price ??
    null;

  let visible = false;
  if (product.price_mode === "show") {
    visible = true;
  } else if (product.price_mode === "ask") {
    visible = false;
  } else {
    // inherit global setting + legacy show_price flag
    visible = globalPriceMode === "show" && product.show_price;
  }

  if (sellingPrice == null) visible = false;

  let discountPercent: number | null = null;
  if (visible && mrp != null && sellingPrice != null && mrp > sellingPrice) {
    discountPercent = Math.round(((mrp - sellingPrice) / mrp) * 100);
  }

  return {
    visible,
    mrp,
    sellingPrice,
    discountPercent,
  };
}
