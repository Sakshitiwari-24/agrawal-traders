import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getStockMap } from "@/lib/stock";

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 5000;
const ALLOWED_UNITS = new Set([
  "pcs",
  "meter",
  "box",
  "kg",
  "litre",
  "set",
  "sqft",
  "length",
  "bag",
]);

interface ParsedImportRow {
  rowNumber: number;
  sku: string;
  name: string;
  category: string;
  brand: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  gstPercent: number;
  hsnCode: string;
  openingStock: number;
  minStockLevel: number;
  isActive: boolean;
  imageUrl: string | null;
  errors: string[];
}

function getField(raw: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    for (const actualKey of Object.keys(raw)) {
      if (actualKey.trim().toLowerCase() === k.toLowerCase()) {
        const v = raw[actualKey];
        if (v !== null && v !== undefined) return String(v).trim();
      }
    }
  }
  return "";
}

function parseSpreadsheetRows(buffer: Buffer, filename: string): Record<string, unknown>[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = buffer.toString("utf8");
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    return parsed.data || [];
  }
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const wb = XLSX.read(buffer, { type: "buffer" });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) return [];
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
      defval: "",
    });
  }
  throw new Error("Unsupported file type. Upload a .csv or .xlsx file.");
}

function validateRows(rawRows: Record<string, unknown>[]): ParsedImportRow[] {
  return rawRows.map((raw, idx) => {
    const rowNumber = idx + 2;
    const sku = getField(raw, ["SKU", "sku", "Code", "code"]);
    const name = getField(raw, ["Name", "name", "Product", "ProductName"]);
    const category = getField(raw, ["Category", "category"]);
    const brand = getField(raw, ["Brand", "brand"]);
    const unitRaw = (getField(raw, ["Unit", "unit"]) || "pcs").toLowerCase();
    const purchasePrice = Number(
      getField(raw, ["PurchasePrice", "purchase_price", "Cost"]) || 0
    );
    const sellingPrice = Number(
      getField(raw, ["SellingPrice", "selling_price", "Price", "MRP"]) || 0
    );
    const gstRaw = getField(raw, ["GSTPercent", "gst_percent", "GST", "gst"]);
    const gstPercent = gstRaw === "" ? 18 : Number(gstRaw);
    const hsnCode = getField(raw, ["HSN", "hsnCode", "hsn"]) || "7307";
    const stockRaw = getField(raw, [
      "OpeningStock",
      "CurrentStock",
      "Stock",
      "opening_stock",
    ]);
    const openingStock = stockRaw === "" ? 0 : Number(stockRaw);
    const minRaw = getField(raw, ["MinStockAlert", "minStockLevel", "MinStock"]);
    const minStockLevel = minRaw === "" ? 5 : Number(minRaw);
    const activeRaw = getField(raw, ["Active", "isActive"]).toLowerCase();
    const isActive = activeRaw === "" ? true : !["no", "false", "0"].includes(activeRaw);
    const imageUrl = getField(raw, ["ImagePath", "imageUrl", "Image"]) || null;

    const errors: string[] = [];
    if (!sku) errors.push("Missing SKU");
    if (!name) errors.push("Missing Name");
    if (!category) errors.push("Missing Category");
    if (!ALLOWED_UNITS.has(unitRaw)) {
      errors.push(`Unknown unit "${unitRaw}"`);
    }
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      errors.push("Invalid or negative PurchasePrice");
    }
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      errors.push("Invalid or negative SellingPrice");
    }
    if (!Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 100) {
      errors.push("GSTPercent must be between 0 and 100");
    }
    if (!Number.isFinite(openingStock) || openingStock < 0) {
      errors.push("OpeningStock cannot be negative");
    }
    if (!Number.isFinite(minStockLevel) || minStockLevel < 0) {
      errors.push("MinStockAlert cannot be negative");
    }

    return {
      rowNumber,
      sku,
      name,
      category,
      brand,
      unit: unitRaw,
      purchasePrice,
      sellingPrice,
      gstPercent,
      hsnCode,
      openingStock,
      minStockLevel,
      isActive,
      imageUrl,
      errors,
    };
  });
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const template = new URL(request.url).searchParams.get("template");
  if (template === "1") {
    const sample = [
      "SKU,Name,Category,Brand,Unit,PurchasePrice,SellingPrice,GSTPercent,HSN,OpeningStock,MinStockAlert,Active,ImagePath",
      "SAMPLE-CPVC-25,Astral CPVC Pipe 25mm 3m,Pipes & Fittings,Astral,pcs,210,275,18,3917,40,10,YES,",
      "SAMPLE-TAP-01,Jaquar Pillar Cock Chrome,Taps & Showers,Jaquar,pcs,850,1190,18,8481,15,5,YES,",
    ].join("\n");
    return new NextResponse(sample, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="products-import-template.csv"',
      },
    });
  }

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const mode = String(formData.get("mode") || "preview").toLowerCase();
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "CSV or XLSX file is required" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json(
      { error: "File size must be between 1 byte and 5 MB" },
      { status: 400 }
    );
  }

  let rawRows: Record<string, unknown>[];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    rawRows = parseSpreadsheetRows(buffer, file.name);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse file" },
      { status: 400 }
    );
  }

  if (rawRows.length === 0) {
    return NextResponse.json({ error: "File contains no data rows" }, { status: 400 });
  }
  if (rawRows.length > MAX_IMPORT_ROWS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_IMPORT_ROWS} rows allowed per import` },
      { status: 400 }
    );
  }

  const validated = validateRows(rawRows);
  const validRows = validated.filter((r) => r.errors.length === 0);
  const invalidRows = validated.filter((r) => r.errors.length > 0);

  if (mode !== "commit") {
    return NextResponse.json({
      totalRows: validated.length,
      validCount: validRows.length,
      errorCount: invalidRows.length,
      preview: validated.slice(0, 200),
      errors: invalidRows.map((r) => ({
        rowNumber: r.rowNumber,
        sku: r.sku,
        name: r.name,
        errors: r.errors,
      })),
    });
  }

  if (validRows.length === 0) {
    return NextResponse.json(
      { error: "No valid rows to import. Fix validation errors first." },
      { status: 400 }
    );
  }

  try {
    const stockMap = await getStockMap();
    const result = await prisma.$transaction(async (tx) => {
      const [existingCats, existingBrands, existingProducts] =
        await Promise.all([
          tx.category.findMany(),
          tx.brand.findMany(),
          tx.product.findMany({ select: { id: true, sku: true } }),
        ]);

      const catByName = new Map(
        existingCats.map((c) => [c.name.trim().toLowerCase(), c.id])
      );
      const brandByName = new Map(
        existingBrands.map((b) => [b.name.trim().toLowerCase(), b.id])
      );
      const prodBySku = new Map(
        existingProducts.map((p) => [p.sku.trim().toLowerCase(), p.id])
      );

      let created = 0;
      let updated = 0;
      const skipped = invalidRows.length;

      for (const row of validRows) {
        const catKey = row.category.trim().toLowerCase();
        let categoryId = catByName.get(catKey);
        if (!categoryId) {
          const newCat = await tx.category.create({
            data: {
              name: row.category.trim(),
              slug: `${slugify(row.category)}-${Date.now().toString(36).slice(-4)}`,
            },
          });
          categoryId = newCat.id;
          catByName.set(catKey, categoryId);
        }

        let brandId: string | null = null;
        if (row.brand) {
          const brandKey = row.brand.trim().toLowerCase();
          brandId = brandByName.get(brandKey) ?? null;
          if (!brandId) {
            const newBrand = await tx.brand.create({
              data: {
                name: row.brand.trim(),
                slug: `${slugify(row.brand)}-${Date.now().toString(36).slice(-4)}`,
              },
            });
            brandId = newBrand.id;
            brandByName.set(brandKey, brandId);
          }
        }

        const existingId = prodBySku.get(row.sku.trim().toLowerCase());
        if (existingId) {
          await tx.product.update({
            where: { id: existingId },
            data: {
              name: row.name,
              categoryId,
              brandId,
              unit: row.unit,
              purchasePrice: row.purchasePrice,
              sellingPrice: row.sellingPrice,
              gstPercent: row.gstPercent,
              hsnCode: row.hsnCode,
              minStockLevel: row.minStockLevel,
              isActive: row.isActive,
              ...(row.imageUrl ? { imageUrl: row.imageUrl } : {}),
            },
          });

          const currentStock = stockMap[existingId] ?? 0;
          const stockDelta = row.openingStock - currentStock;
          if (stockDelta !== 0) {
            await tx.stockMovement.create({
              data: {
                productId: existingId,
                type: "ADJUST",
                quantity: stockDelta,
                reason: "CSV/XLSX Import Stock Sync",
                reference: row.sku,
                userId: session.user.id,
              },
            });
            stockMap[existingId] = row.openingStock;
          }
          updated += 1;
        } else {
          const createdProd = await tx.product.create({
            data: {
              sku: row.sku,
              name: row.name,
              slug: `${slugify(row.name)}-${slugify(row.sku)}-${Date.now().toString(36).slice(-4)}`,
              categoryId,
              brandId,
              unit: row.unit,
              purchasePrice: row.purchasePrice,
              sellingPrice: row.sellingPrice,
              gstPercent: row.gstPercent,
              hsnCode: row.hsnCode,
              minStockLevel: row.minStockLevel,
              isActive: row.isActive,
              imageUrl: row.imageUrl,
            },
          });
          prodBySku.set(row.sku.trim().toLowerCase(), createdProd.id);

          if (row.openingStock > 0) {
            await tx.stockMovement.create({
              data: {
                productId: createdProd.id,
                type: "IN",
                quantity: row.openingStock,
                reason: "CSV/XLSX Import Opening Stock",
                reference: row.sku,
                userId: session.user.id,
              },
            });
          }
          created += 1;
        }
      }

      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "PRODUCT_BULK_IMPORT",
        entity: "Product",
        details: `Bulk import (${file.name}): ${created} created, ${updated} updated, ${skipped} skipped/failed`,
      });

      return {
        created,
        updated,
        skipped,
        failed: invalidRows.length,
        errors: invalidRows.map((r) => ({
          rowNumber: r.rowNumber,
          sku: r.sku,
          name: r.name,
          errors: r.errors,
        })),
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Product import failed" },
      { status: 500 }
    );
  }
}
