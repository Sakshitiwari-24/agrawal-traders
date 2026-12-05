"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Ruler } from "lucide-react";
import { TileCalculatorWidget } from "@/components/storefront/TileCalculatorWidget";

export default function TileCalculatorPage() {
  const [pipeRun, setPipeRun] = useState("30");
  const [pipeLen, setPipeLen] = useState("3");

  const runVal = Math.max(0, parseFloat(pipeRun) || 0);
  const lenVal = Math.max(1, parseFloat(pipeLen) || 3);
  const pipeCount = Math.ceil(runVal / lenVal);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-10">
      <div>
        <h1 className="font-heading text-3xl font-bold text-slate-900 mb-2">
          Tile &amp; Pipe Calculators
        </h1>
        <p className="text-slate-600">
          Plan exact quantities before requesting your quote from Agrawal Traders.
        </p>
      </div>

      <TileCalculatorWidget />

      {/* Pipe Estimator */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="font-heading text-xl font-bold text-primary-900 flex items-center gap-2">
          <Ruler className="w-5 h-5 text-accent-500" />
          <span>Pipe Length Estimator</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Total Run Length (metres)
            </label>
            <input
              type="number"
              min="1"
              value={pipeRun}
              onChange={(e) => setPipeRun(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Standard Pipe Length
            </label>
            <select
              value={pipeLen}
              onChange={(e) => setPipeLen(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="3">3 Metres (CPVC / UPVC)</option>
              <option value="6">6 Metres (Agri / GI)</option>
            </select>
          </div>
          <div className="bg-primary-50 border border-primary-100 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-600">Pipes Required</p>
            <p className="font-heading text-xl font-bold text-primary-900">
              {pipeCount} length{pipeCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Reminder: Don&apos;t forget to add elbows, tees, couplers, and solvent
          cement from{" "}
          <Link href="/category/pipe-fittings" className="text-primary-800 underline">
            Pipe Fittings &amp; Adhesives
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
