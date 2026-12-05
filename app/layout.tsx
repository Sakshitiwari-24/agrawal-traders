import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { StickyWhatsApp } from "@/components/layout/StickyWhatsApp";
import { LocalBusinessJsonLd } from "@/components/storefront/JsonLd";
import { getShopSettings } from "@/lib/data";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getShopSettings();
  const title = `${settings.shop_name} | Hardware & Sanitaryware Store`;
  const description = `Shop genuine power tools, CPVC/PVC pipes, paints, electricals, wash basins, commodes, taps, tiles, and water tanks at ${settings.shop_name}, ${settings.address}.`;

  return {
    title: {
      default: title,
      template: `%s | ${settings.shop_name}`,
    },
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "en_IN",
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getShopSettings();

  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <body className="min-h-screen flex flex-col">
        <LocalBusinessJsonLd settings={settings} />
        <AppProviders>
          <Header settings={settings} />
          <main className="flex-1">{children}</main>
          <Footer settings={settings} />
          <StickyWhatsApp
            whatsappNumber={settings.whatsapp_number}
            shopName={settings.shop_name}
          />
        </AppProviders>
      </body>
    </html>
  );
}
