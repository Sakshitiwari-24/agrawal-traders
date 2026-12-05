/**
 * Single-file shop configuration.
 * Edit these placeholders to customize your business details across the site.
 * When Supabase `settings` table is populated, admin-edited values override these defaults.
 */
export const SHOP_CONFIG = {
  shopName: "Agrawal Traders",
  shopNameHi: "अग्रवाल ट्रेडर्स",
  tagline: "Trusted Hardware, Plumbing & Sanitaryware Store",
  taglineHi: "विश्वसनीय हार्डवेयर, प्लंबिंग और सैनिटरीवेयर स्टोर",
  address: "[ADDRESS]",
  addressHi: "[पता]",
  city: "[CITY]",
  state: "[STATE]",
  pincode: "[PINCODE]",
  phone: "[NUMBER]",
  whatsappNumber: "919999999999", // Format: country code + 10-digit number without + or spaces
  email: "info@agrawaltraders.com",
  timings: "Mon-Sat 9:00 AM - 8:00 PM",
  timingsHi: "सोमवार-शनिवार सुबह 9:00 - रात 8:00",
  sundayTimings: "Sunday: Closed (Emergency Contractor Orders by Call)",
  gstNo: "[GST NO.]",
  currencySymbol: "₹",
  googleMapEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3501.999999!2d77.2090!3d28.6139!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjjCsDM2JzUwLjAiTiA3N8KwMTInMzIuNCJF!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin",
  googleMapDirectionsUrl: "https://maps.google.com/?q=[ADDRESS]",
  heroBanners: [
    {
      id: "banner-1",
      title: "Complete Hardware & Sanitaryware Under One Roof",
      titleHi: "एक ही छत के नीचे संपूर्ण हार्डवेयर और सैनिटरीवेयर",
      subtitle:
        "Wholesale & retail prices for homeowners, plumbers, contractors, and builders.",
      subtitleHi:
        "घर मालिकों, प्लंबर, ठेकेदारों और बिल्डरों के लिए थोक और खुदरा मूल्य।",
      ctaText: "Browse Catalogue",
      ctaTextHi: "कैटलॉग देखें",
      ctaHref: "/catalogue",
      imageUrl: "/images/hero-hardware.jpg",
    },
    {
      id: "banner-2",
      title: "Genuine Brands, Same-Day Local Delivery",
      titleHi: "असली ब्रांड, उसी दिन स्थानीय डिलीवरी",
      subtitle:
        "Authorized dealer for top pipes, bath fittings, power tools, paints & pumps.",
      subtitleHi:
        "शीर्ष पाइप, बाथ फिटिंग, पावर टूल्स, पेंट और पंप के अधिकृत डीलर।",
      ctaText: "Request Bulk Quote",
      ctaTextHi: "थोक कोटेशन मांगें",
      ctaHref: "/enquiry-cart",
      imageUrl: "/images/hero-sanitary.jpg",
    },
  ],
  testimonials: [
    {
      id: "t1",
      name: "Rajesh Sharma",
      role: "Civil Contractor",
      quote:
        "Best wholesale rates on Astral CPVC pipes and Jaquar fittings. Always ready stock for urgent site requirements.",
    },
    {
      id: "t2",
      name: "Amit Verma",
      role: "Master Plumber",
      quote:
        "I send my clients directly here for wash basins and commodes. Genuine products and helpful staff.",
    },
    {
      id: "t3",
      name: "Sunita Gupta",
      role: "Homeowner",
      quote:
        "Renovated two bathrooms using their WhatsApp quote service. Transparent pricing and quick delivery.",
    },
  ],
} as const;

export type ShopConfig = typeof SHOP_CONFIG;
