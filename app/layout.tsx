import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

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

export const metadata: Metadata = {
  title: "Agrawal Traders — POS & Inventory App",
  description: "Hardware & Sanitaryware Billing, Inventory & Customer Portal",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0f3d73",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <body className="min-h-screen bg-slate-100 text-slate-900">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
