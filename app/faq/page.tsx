import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers to common questions about bulk contractor pricing, delivery, GST billing, and warranty.",
};

const FAQS = [
  {
    q: "Do you provide wholesale rates for contractors, plumbers, and builders?",
    a: "Yes. We offer special trade discounts on bulk orders of pipes, fittings, sanitaryware, tiles, and power tools. Add your items to the Enquiry Cart and send them via WhatsApp for an instant trade quote.",
  },
  {
    q: "Do you provide GST invoices?",
    a: "Yes, 100% genuine GST tax invoices are provided on all retail and B2B/contractor purchases.",
  },
  {
    q: "How does local delivery work?",
    a: "We arrange same-day or next-day local delivery for bulky items like water tanks, commodes, tiles, and pipe bundles depending on your site distance and order size.",
  },
  {
    q: "Why do some products say 'Ask Price' instead of a fixed price?",
    a: "Items like tiles, bulk pipes, and select sanitaryware fluctuate with brand schemes and order quantity. Click 'Enquire on WhatsApp' to get today's best rate.",
  },
  {
    q: "Are products covered under manufacturer warranty?",
    a: "Yes, all branded taps, geysers, pumps, power tools, and sanitaryware carry official manufacturer warranties.",
  },
];

export default function FaqPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="font-heading text-3xl font-bold text-slate-900 mb-2">
        Frequently Asked Questions
      </h1>
      <p className="text-slate-600 mb-8">
        Quick answers about orders, pricing, delivery, and warranties.
      </p>

      <div className="space-y-4">
        {FAQS.map((item) => (
          <details
            key={item.q}
            className="bg-white border border-slate-200 rounded-xl p-5 group"
          >
            <summary className="font-heading font-semibold text-slate-900 cursor-pointer list-none flex items-center justify-between">
              <span>{item.q}</span>
              <span className="text-accent-600 font-bold ml-4">+</span>
            </summary>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
