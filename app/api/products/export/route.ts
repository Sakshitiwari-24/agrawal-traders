import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import * as XLSX from "xlsx";
import { authOptions } from "@/lib/auth";
import { sanitizeSpreadsheetCell, toCsvCell } from "@/lib/csv";
import { toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { getStockMap } from "@/lib/stock";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "csv").toLowerCase();
  const q = searchParams.get("q")?.trim() || "";
  const categoryId = searchParams.get("categoryId")?.trim() || "";
  const brandId = searchParams.get("brandId")?.trim() || "";
  const includeInactive = searchParams.get("includeInactive") !== "false";

  const where: Record<string, unknown> = {};
  if (!includeInactive) where.isActive = true;
  if (categoryId) where.categoryId = categoryId;
  if (brandId) where.brandId = brandId;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { hsnCode: { contains: q, mode: "insensitive" } },
    ];
  }

  const [products, stockMap] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        brand: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    getStockMap(),
  ]);

  const rows = products.map((p) => ({
    SKU: p.sku,
    Name: p.name,
    Category: p.category.name,
    Brand: p.brand?.name ?? "",
    Unit: p.unit,
    PurchasePrice: toNum(p.purchasePrice),
    SellingPrice: toNum(p.sellingPrice),
    GSTPercent: toNum(p.gstPercent),
    HSN: p.hsnCode,
    CurrentStock: stockMap[p.id] ?? 0,
    MinStockAlert: toNum(p.minStockLevel),
    Active: p.isActive ? "YES" : "NO",
    ImagePath: p.imageUrl ?? "",
  }));

  if (format === "xlsx") {
    const sanitized = rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        out[k] = typeof v === "string" ? sanitizeSpreadsheetCell(v) : v;
      }
      return out;
    });
    const ws = XLSX.utils.json_to_sheet(sanitized);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="agrawal-products.xlsx"',
        "Cache-Control": "private, no-store",
      },
    });
  }

  const headers = [
    "SKU",
    "Name",
    "Category",
    "Brand",
    "Unit",
    "PurchasePrice",
    "SellingPrice",
    "GSTPercent",
    "HSN",
    "CurrentStock",
    "MinStockAlert",
    "Active",
    "ImagePath",
  ];
  const csvLines = [
    headers.map(toCsvCell).join(","),
    ...rows.map((r) => Object.values(r).map(toCsvCell).join(",")),
  ];

  return new NextResponse(csvLines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="agrawal-products.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
