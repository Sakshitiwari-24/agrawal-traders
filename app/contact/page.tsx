import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { ContactFormClient } from "@/components/storefront/ContactFormClient";
import { getShopSettings } from "@/lib/data";
import { buildWhatsAppGeneralUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Call, WhatsApp, or visit our hardware and sanitaryware store for quotes and availability.",
};

export default async function ContactPage() {
  const settings = await getShopSettings();
  const waUrl = buildWhatsAppGeneralUrl(
    settings.whatsapp_number,
    settings.shop_name
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 space-y-10">
      <div>
        <h1 className="font-heading text-3xl font-bold text-slate-900 mb-2">
          Contact Us
        </h1>
        <p className="text-slate-600">
          Reach out for bulk contractor quotes, product availability, or store
          directions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-heading font-bold text-lg text-slate-900">
              {settings.shop_name}
            </h2>
            <div className="space-y-3 text-sm text-slate-700">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-accent-500 shrink-0 mt-1" />
                <span>{settings.address}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-accent-500 shrink-0" />
                <a
                  href={`tel:${settings.phone}`}
                  className="font-semibold text-primary-800 hover:underline"
                >
                  {settings.phone}
                </a>
              </p>
              {settings.email && (
                <p className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-accent-500 shrink-0" />
                  <span>{settings.email}</span>
                </p>
              )}
              <p className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-accent-500 shrink-0 mt-1" />
                <span>{settings.timings}</span>
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <a
                href={`tel:${settings.phone}`}
                className="inline-flex items-center justify-center gap-2 bg-primary-800 hover:bg-primary-900 text-white font-semibold py-2.5 px-4 rounded-lg text-sm"
              >
                <Phone className="w-4 h-4" />
                Call Now
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-lg text-sm"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h2 className="font-heading font-bold text-xl text-slate-900 mb-4">
            Send an Enquiry
          </h2>
          <ContactFormClient />
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-slate-200 h-80 bg-slate-100">
        <iframe
          title="Store Google Map"
          src={settings.map_embed_url || SHOP_CONFIG.googleMapEmbedUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />
      </div>
    </div>
  );
}
