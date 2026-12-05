import Link from "next/link";
import { Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import type { ShopSettings } from "@/types/database";

export function Footer({ settings }: { settings: ShopSettings }) {
  return (
    <footer className="bg-primary-900 text-slate-300 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <h3 className="font-heading font-bold text-lg text-white mb-3">
            {settings.shop_name}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed mb-4">
            Complete range of genuine hardware, plumbing pipes, power tools,
            sanitaryware, tiles, and water tanks for homeowners, plumbers, and
            contractors.
          </p>
          {settings.gst_no && (
            <p className="text-xs text-slate-400 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-accent-400" />
              GSTIN: {settings.gst_no}
            </p>
          )}
        </div>

        <div>
          <h4 className="font-heading font-semibold text-white mb-3">
            Quick Links
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/catalogue" className="hover:text-white transition-colors">
                Product Catalogue
              </Link>
            </li>
            <li>
              <Link href="/brands" className="hover:text-white transition-colors">
                Authorized Brands
              </Link>
            </li>
            <li>
              <Link href="/enquiry-cart" className="hover:text-white transition-colors">
                Enquiry Cart / Bulk Quote
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link href="/faq" className="hover:text-white transition-colors">
                FAQ
              </Link>
            </li>
            <li>
              <Link href="/admin" className="text-slate-400 hover:text-white transition-colors">
                Admin Login
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-white mb-3">
            Popular Categories
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/catalogue?category=pipes-fittings" className="hover:text-white">
                Pipes &amp; Fittings (CPVC/PVC)
              </Link>
            </li>
            <li>
              <Link href="/catalogue?category=taps-showers" className="hover:text-white">
                Taps &amp; Showers
              </Link>
            </li>
            <li>
              <Link href="/catalogue?category=water-closets" className="hover:text-white">
                Water Closets &amp; Commodes
              </Link>
            </li>
            <li>
              <Link href="/catalogue?category=tools" className="hover:text-white">
                Hand &amp; Power Tools
              </Link>
            </li>
            <li>
              <Link href="/catalogue?category=paints-adhesives" className="hover:text-white">
                Paints &amp; Waterproofing
              </Link>
            </li>
            <li>
              <Link href="/catalogue?category=water-tanks" className="hover:text-white">
                Water Tanks &amp; Pumps
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-white mb-3">
            Store Contact
          </h4>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-accent-400 shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-accent-400 shrink-0" />
              <a href={`tel:${settings.phone}`} className="hover:text-white font-medium">
                {settings.phone}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-accent-400 shrink-0 mt-0.5" />
              <span>{settings.timings}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-primary-800 py-4 px-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {settings.shop_name}. All rights reserved.
      </div>
    </footer>
  );
}
