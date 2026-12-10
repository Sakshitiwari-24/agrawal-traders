"use client";

import React, { useState } from "react";
import { Calculator, Info, Ruler } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui/primitives";

const TILE_PRESETS = [
  { label: "600 × 600 mm (4 pcs / 15.5 sq.ft)", sqft: 15.5, pcs: 4 },
  { label: "800 × 800 mm (3 pcs / 20.66 sq.ft)", sqft: 20.66, pcs: 3 },
  { label: "300 × 600 mm (5 pcs / 9.68 sq.ft)", sqft: 9.68, pcs: 5 },
  { label: "1200 × 600 mm (2 pcs / 15.5 sq.ft)", sqft: 15.5, pcs: 2 },
];

export default function CustomerCalculatorsPage() {
  const [unit, setUnit] = useState<"ft" | "m">("ft");
  const [len, setLen] = useState("12");
  const [wid, setWid] = useState("10");
  const [wastagePct, setWastagePct] = useState("10");
  const [presetIdx, setPresetIdx] = useState(0);

  const [pipeRun, setPipeRun] = useState("30");
  const [pipeLength, setPipeLength] = useState<"3" | "6">("3");

  const rawArea =
    Math.max(0, parseFloat(len) || 0) * Math.max(0, parseFloat(wid) || 0);
  const netAreaSqFt = unit === "m" ? rawArea * 10.7639 : rawArea;
  const wastage = Math.max(0, parseFloat(wastagePct) || 0);
  const withWastage = netAreaSqFt * (1 + wastage / 100);

  const preset = TILE_PRESETS[presetIdx];
  const boxes =
    withWastage > 0 ? Math.ceil(withWastage / preset.sqft) : 0;
  const totalTiles = boxes * preset.pcs;
  const adhesiveBags = withWastage > 0 ? Math.ceil(withWastage / 40) : 0;
  const groutKg =
    withWastage > 0 ? Math.max(1, Math.ceil(withWastage / 100)) : 0;

  const pipeLenNum = Number(pipeLength);
  const pipeRunNum = Math.max(0, parseFloat(pipeRun) || 0);
  const pipesNeeded =
    pipeRunNum > 0 ? Math.ceil(pipeRunNum / pipeLenNum) : 0;
  const couplingsNeeded = Math.max(0, pipesNeeded - 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          Tile &amp; Pipe Estimators
        </h1>
        <p className="text-xs text-slate-500">
          Quickly estimate boxes, adhesive, grout, and pipe lengths before requesting a quote.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-accent-500" />
              <span>Tile Box, Adhesive &amp; Grout Calculator</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Unit</label>
                <Select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as "ft" | "m")}
                >
                  <option value="ft">Feet (ft)</option>
                  <option value="m">Metres (m)</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Length ({unit})
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={len}
                  onChange={(e) => setLen(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Width ({unit})
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={wid}
                  onChange={(e) => setWid(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  Tile Size
                </label>
                <Select
                  value={presetIdx}
                  onChange={(e) => setPresetIdx(Number(e.target.value))}
                >
                  {TILE_PRESETS.map((p, i) => (
                    <option key={p.label} value={i}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Wastage %
                </label>
                <Input
                  type="number"
                  min="0"
                  max="50"
                  value={wastagePct}
                  onChange={(e) => setWastagePct(e.target.value)}
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600">Net Area:</span>
                <strong>{netAreaSqFt.toFixed(1)} sq.ft</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Area (+{wastage}% wastage):
                </span>
                <strong>{withWastage.toFixed(1)} sq.ft</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total Tiles:</span>
                <strong>{totalTiles} pcs</strong>
              </div>
              <div className="flex justify-between text-primary-900 font-bold text-base border-t border-slate-200 pt-2">
                <span>Boxes Needed:</span>
                <span>{boxes} boxes</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600">
                <div className="bg-white border border-slate-200 rounded-lg p-2">
                  Adhesive: <strong>{adhesiveBags} bags</strong> (20 kg)
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-2">
                  Tile Grout: <strong>{groutKg} kg</strong>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Ruler className="w-4 h-4 text-primary-700" />
              <span>Pipe Length &amp; Fittings Estimator</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Total Run (metres)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={pipeRun}
                  onChange={(e) => setPipeRun(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Standard Pipe Length
                </label>
                <Select
                  value={pipeLength}
                  onChange={(e) =>
                    setPipeLength(e.target.value as "3" | "6")
                  }
                >
                  <option value="3">3 Metres (Standard CPVC/SWR)</option>
                  <option value="6">6 Metres (Long PVC/HDPE)</option>
                </Select>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-primary-900 font-bold text-base">
                <span>Pipes Needed ({pipeLength}m):</span>
                <span>{pipesNeeded} lengths</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Estimated Straight Couplings:</span>
                <strong>{couplingsNeeded} pcs</strong>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div className="space-y-1">
                <p className="font-semibold">Fittings &amp; Consumables Reminder</p>
                <p className="text-[11px] text-amber-800">
                  Remember to add elbows (90°/45°), tees, brass MTA/FTA adapters, ball valves, solvent cement, and Teflon tape based on turns and outlets in your plumbing layout.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
