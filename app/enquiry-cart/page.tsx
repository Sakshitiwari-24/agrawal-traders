import type { Metadata } from "next";
import { EnquiryCartClient } from "@/components/storefront/EnquiryCartClient";
import { getShopSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "Enquiry Cart",
  description:
    "Review your selected hardware and sanitaryware items and send a combined quote request on WhatsApp.",
};

export default async function EnquiryCartPage() {
  const settings = await getShopSettings();
  return <EnquiryCartClient whatsappNumber={settings.whatsapp_number} />;
}
