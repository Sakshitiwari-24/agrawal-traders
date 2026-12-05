import type { Metadata } from "next";
import Link from "next/link";
import { Award, Building2, ShieldCheck, Users } from "lucide-react";
import { getShopSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about our local hardware and sanitaryware store serving homeowners, plumbers, contractors, and builders.",
};

export default async function AboutPage() {
  const settings = await getShopSettings();

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-10">
      <div className="space-y-4">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900">
          About {settings.shop_name}
        </h1>
        <p className="text-lg text-slate-600 leading-relaxed">
          Located at {settings.address}, {settings.shop_name} is your one-stop
          destination for quality hardware, plumbing pipes, power tools, paints,
          electricals, sanitaryware, tiles, and water storage solutions.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {[
          {
            icon: Users,
            title: "Who We Serve",
            desc: "Homeowners renovating a single bathroom, master plumbers needing urgent fittings, and civil contractors managing multi-storey projects.",
          },
          {
            icon: Award,
            title: "Genuine Products Only",
            desc: "Every pipe, tap, motor, and power tool is sourced through authorized brand channels with GST invoice and manufacturer warranty.",
          },
          {
            icon: Building2,
            title: "Bulk & Project Supply",
            desc: "Send your material list via our Enquiry Cart or WhatsApp for fast trade quotations and scheduled site deliveries.",
          },
          {
            icon: ShieldCheck,
            title: "Transparent Pricing",
            desc: "Clear upfront pricing on standard items and instant WhatsApp quotes for bulk or project-specific sanitaryware.",
          },
        ].map((card) => (
          <div
            key={card.title}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-2 shadow-sm"
          >
            <card.icon className="w-7 h-7 text-accent-500" />
            <h2 className="font-heading font-bold text-lg text-slate-900">
              {card.title}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {card.desc}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-primary-900 text-white rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-bold">
            Need a quote for your site or home?
          </h2>
          <p className="text-slate-200 text-sm">
            Browse our catalogue or talk to our team directly.
          </p>
        </div>
        <Link
          href="/catalogue"
          className="bg-accent-500 hover:bg-accent-600 text-white font-semibold px-6 py-3 rounded-xl shrink-0"
        >
          Explore Catalogue
        </Link>
      </div>
    </div>
  );
}
