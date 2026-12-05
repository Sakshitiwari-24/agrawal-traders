"use client";

import React, { useMemo, useState } from "react";
import { Calculator, Check, ClipboardPlus } from "lucide-react";
import { useCart } from "@/components/providers/AppProviders";
import type { Product } from "@/types/database";

const TILE_PRESETS = [
  { label: "600 × 600 mm (4 pcs / 15.5 sq.ft)", sqftPerBox: 15.5, pcsPerBox: 4 },
  { label: "800 × 800 mm (3 pcs / 20.66 sq.ft)", sqftPerBox: 20.66, pcsPerBox: 3 },
  { label: "600 × 1200 mm (2 pcs / 15.5 sq.ft)", sqftPerBox: 15.5, pcsPerBox: 2 },
  { label: "300 × 600 mm (5 pcs / 9.68 sq.ft)", sqftPerBox: 9.68, pcsPerBox: 5 },
  { label: "300 × 450 mm (6 pcs / 9.0 sq.ft)", sqftPerBox: 9.0, pcsPerBox: 6 },
  { label: "300 × 300 mm (9 pcs / 8.7 sq.ft)", sqftPerBox: 8.7, pcsPerBox: 9 },
];

export function TileCalculatorWidget({ product }: { product?: Product }) {
  const { addItem } = useCart();
  const [unit, setUnit] = useState<"ft" | "m">("ft");
  const [length, setLength] = useState("12");
  const [width, setWidth] = useState("10");
  const [wastage, setWastage] = useState("10");
  const [presetIdx, setPresetIdx] = useState(0);
  const [added, setAdded] = useState(false);

  const productSqft = product?.specs?.["Sq. Ft. Per Box"]
    ? parseFloat(product.specs["Sq. Ft. Per Box"])
    : null;
  const productPcs = product?.specs?.["Pieces Per Box"]
    ? parseInt(product.specs["Pieces Per Box"], 10)
    : null;

  const sqftPerBox = productSqft || TILE_PRESETS[presetIdx].sqftPerBox;
  const pcsPerBox = productPcs || TILE_PRESETS[presetIdx].pcsPerBox;

  const result = useMemo(() => {
    const l = Math.max(0, parseFloat(length) || 0);
    const w = Math.max(0, parseFloat(width) || 0);
    const wast = Math.max(0, parseFloat(wastage) || 0);
    const areaSqFt = unit === "m" ? l * w * 10.7639 : l * w;
    const withWastage = areaSqFt * (1 + wast / 100);
    const boxes = Math.ceil(withWastage / sqftPerBox);
    const tiles = boxes * pcsPerBox;
    const adhesiveBags = Math.max(1, Math.ceil(withWastage / 45));
    const groutKg = Math.max(1, Math.ceil(withWastage / 70));
    return { areaSqFt, withWastage, boxes, tiles, adhesiveBags, groutKg };
  }, [length, width, wastage, unit, sqftPerBox, pcsPerBox]);

  const handleAddBoxes = () => {
    addItem(
      {
        productId: product?.id ?? "tile-calc-custom",
        slug: product?.slug ?? "kajaria-600x600-matt",
        name: product?.name ?? `Tiles (${TILE_PRESETS[presetIdx].label})`,
        unitLabel: "box",
        mrp: null,
        price: null,
        showPrice: false,
        imageUrl: product?.images?.[0]?.image_url ?? "/images/cat-tiles.jpg",
      },
      Math.max(1, result.boxes)
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="font-heading text-xl font-bold text-primary-900 flex items-center gap-2">
          <Calculator className="w-5 h-5 text-accent-500" />
          <span>Tile Box &amp; Material Calculator</span>
        </h2>
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setUnit("ft")}
            className={`px-3 py-1 rounded-md ${
              unit === "ft" ? "bg-primary-800 text-white" : "text-slate-600"
            }`}
          >
            Feet
          </button>
          <button
            type="button"
            onClick={() => setUnit("m")}
            className={`px-3 py-1 rounded-md ${
              unit === "m" ? "bg-primary-800 text-white" : "text-slate-600"
            }`}
          >
            Metres
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Room Length ({unit})
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={length}
                onChange={(e) => setLength(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Room Width ({unit})
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {!productSqft && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tile Size
              </label>
              <select
                value={presetIdx}
                onChange={(e) => setPresetIdx(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {TILE_PRESETS.map((p, idx) => (
                  <option key={p.label} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Wastage % (recommended 10%)
            </label>
            <input
              type="number"
              min="0"
              max="30"
              value={wastage}
              onChange={(e) => setWastage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Net Area:</span>
              <strong>{result.areaSqFt.toFixed(1)} sq.ft</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">With {wastage || 0}% Wastage:</span>
              <strong>{result.withWastage.toFixed(1)} sq.ft</strong>
            </div>
            <div className="flex justify-between text-base text-primary-900 border-t border-slate-200 pt-2">
              <span className="font-semibold">Boxes Required:</span>
              <strong>
                {result.boxes} boxes ({result.tiles} tiles)
              </strong>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Tile Adhesive (20kg bags):</span>
              <strong>~{result.adhesiveBags} bags</strong>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Tile Grout:</span>
              <strong>~{result.groutKg} kg</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddBoxes}
            className="w-full mt-3 inline-flex items-center justify-center gap-2 bg-primary-800 hover:bg-primary-900 text-white text-sm font-semibold py-2.5 px-4 rounded-xl transition-colors"
          >
            {added ? <Check className="w-4 h-4" /> : <ClipboardPlus className="w-4 h-4" />}
            <span>
              {added
                ? `Added ${result.boxes} boxes to Cart`
                : `Add ${result.boxes} Boxes to Enquiry Cart`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
