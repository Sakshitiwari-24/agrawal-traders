"use client";

import React, { useState } from "react";
import { Calculator, CheckCircle2, MessageCircle } from "lucide-react";

const PROJECT_PRESETS = {
  bathroom: {
    label: "1 Complete Bathroom",
    items: [
      { name: "CPVC Pipe 3/4\" (3m lengths)", qty: 8, estPrice: 340 },
      { name: "Brass Elbows, Tees & Couplers", qty: 18, estPrice: 120 },
      { name: "Wall Hung / One-Piece Commode", qty: 1, estPrice: 8500 },
      { name: "Wash Basin + Pillar Cock", qty: 1, estPrice: 3200 },
      { name: "Diverter / Wall Mixer + Shower", qty: 1, estPrice: 4800 },
      { name: "Bathroom Wall & Floor Tiles (sq.ft)", qty: 160, estPrice: 55 },
    ],
  },
  kitchen: {
    label: "Modular Kitchen Plumbing",
    items: [
      { name: "SS 304 Kitchen Sink (24x18\")", qty: 1, estPrice: 6400 },
      { name: "Sink Mixer Tap (Swivel Spout)", qty: 1, estPrice: 2800 },
      { name: "CPVC Pipe & Fittings Kit", qty: 1, estPrice: 2400 },
      { name: "3L Instant Kitchen Geyser", qty: 1, estPrice: 3990 },
    ],
  },
  house2bhk: {
    label: "2 BHK Plumbing & Tank Rough-In",
    items: [
      { name: "1000L Triple-Layer Water Tank", qty: 1, estPrice: 6800 },
      { name: "0.5 HP Self-Priming Water Pump", qty: 1, estPrice: 3890 },
      { name: "CPVC Pipes (3/4\" & 1\" Bundle)", qty: 24, estPrice: 380 },
      { name: "SWR 110mm Drainage Pipes (3m)", qty: 10, estPrice: 890 },
      { name: "15L 5-Star Storage Geysers", qty: 2, estPrice: 8950 },
    ],
  },
} as const;

type PresetKey = keyof typeof PROJECT_PRESETS;

export function MaterialCalculator({
  whatsappNumber,
}: {
  whatsappNumber: string;
}) {
  const [preset, setPreset] = useState<PresetKey>("bathroom");
  const [tier, setTier] = useState<"standard" | "premium">("standard");

  const active = PROJECT_PRESETS[preset];

  const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
  const checklistText = active.items
    .map((item) => `- ${item.name} × ${item.qty}`)
    .join("\n");
  const waText = encodeURIComponent(
    `Hello! I used your Material Estimator for "${active.label}" (${tier.toUpperCase()} tier):\n${checklistText}\nPlease share your best package quote.`
  );

  return (
    <section className="max-w-7xl mx-auto px-4">
      <div className="bg-gradient-to-br from-white to-primary-50/70 border border-primary-100 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-600 bg-accent-50 px-3 py-1 rounded-full">
              <Calculator className="w-3.5 h-3.5" />
              Project Material Estimator
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
              Estimate Your Bathroom or Site Material Cost
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Planning a renovation or new build? Pick a project preset and
              brand tier to get an instant ballpark bill of materials.
            </p>

            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Project Scope
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                  {(Object.keys(PROJECT_PRESETS) as PresetKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreset(key)}
                      className={`text-left px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                        preset === key
                          ? "bg-primary-800 text-white border-primary-800 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:border-primary-400"
                      }`}
                    >
                      {PROJECT_PRESETS[key].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Brand Tier
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTier("standard")}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold ${
                      tier === "standard"
                        ? "bg-accent-500 text-white border-accent-500"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    Standard (Value)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTier("premium")}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold ${
                      tier === "premium"
                        ? "bg-accent-500 text-white border-accent-500"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    Premium (Designer)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="font-heading font-bold text-slate-900">
                Estimated Checklist — {active.label}
              </h3>
              <span className="text-xs font-medium text-slate-500 uppercase">
                {tier} Tier
              </span>
            </div>

            <ul className="divide-y divide-slate-100 text-sm">
              {active.items.map((item) => (
                <li
                  key={item.name}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <span className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{item.name}</span>
                  </span>
                  <span className="font-semibold text-primary-900 shrink-0">
                    Qty: {item.qty}
                  </span>
                </li>
              ))}
            </ul>

            <div className="bg-slate-50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Complete Material Checklist</p>
                <p className="font-heading text-base font-bold text-primary-900">
                  {active.items.length} Essential Items ({tier.toUpperCase()})
                </p>
              </div>
              <a
                href={`https://wa.me/${cleanNumber}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-3 rounded-xl shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Get Exact Quote on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
