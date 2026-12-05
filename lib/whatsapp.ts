import type { CartItem } from "@/types/database";

export function buildWhatsAppProductUrl(
  whatsappNumber: string,
  productName: string,
  variantLabel?: string,
  sku?: string | null
): string {
  const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
  const lines = [
    `Hello! I am interested in this product:`,
    `*Product:* ${productName}`,
  ];
  if (variantLabel) lines.push(`*Variant/Size:* ${variantLabel}`);
  if (sku) lines.push(`*SKU:* ${sku}`);
  lines.push(`Please share availability and best price.`);

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildWhatsAppCartUrl(
  whatsappNumber: string,
  items: CartItem[],
  customerName?: string,
  customerPhone?: string
): string {
  const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
  const lines = [`Hello! I would like a quote for the following items:`];

  items.forEach((item, idx) => {
    const variant = item.variantLabel ? ` (${item.variantLabel})` : "";
    const unit = item.unitLabel ? ` ${item.unitLabel}` : "";
    lines.push(`${idx + 1}. ${item.name}${variant} × ${item.quantity}${unit}`);
  });

  if (customerName || customerPhone) {
    lines.push("");
    if (customerName) lines.push(`Name: ${customerName}`);
    if (customerPhone) lines.push(`Phone: ${customerPhone}`);
  }

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildWhatsAppGeneralUrl(
  whatsappNumber: string,
  shopName: string
): string {
  const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
  const text = `Hello ${shopName}! I would like to enquire about hardware/sanitaryware items.`;
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(text)}`;
}
