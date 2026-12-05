"use client";

import { MessageCircle } from "lucide-react";
import { buildWhatsAppGeneralUrl } from "@/lib/whatsapp";

export function StickyWhatsApp({
  whatsappNumber,
  shopName,
}: {
  whatsappNumber: string;
  shopName: string;
}) {
  const url = buildWhatsAppGeneralUrl(whatsappNumber, shopName);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-3 rounded-full shadow-lg hover:shadow-xl transition-all"
    >
      <MessageCircle className="w-5 h-5" />
      <span className="hidden sm:inline text-sm">WhatsApp</span>
    </a>
  );
}
