import type { ShopSettings } from "@/types/database";

export function LocalBusinessJsonLd({ settings }: { settings: ShopSettings }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HardwareStore",
    name: settings.shop_name,
    address: {
      "@type": "PostalAddress",
      streetAddress: settings.address,
      addressCountry: "IN",
    },
    telephone: settings.phone,
    openingHours: settings.timings,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
