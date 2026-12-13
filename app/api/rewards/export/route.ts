import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import * as XLSX from "xlsx";
import { authOptions } from "@/lib/auth";
import { sanitizeSpreadsheetCell, toCsvCell } from "@/lib/csv";
import { toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { resolveSafeReceiptAbsPath } from "@/lib/rewards-server";
import { buildZipBuffer, type ZipEntryInput } from "@/lib/zip";

function buildXlsxResponse(
  rows: Record<string, unknown>[],
  sheetName: string,
  filename: string
) {
  const sanitized = rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = typeof v === "string" ? sanitizeSpreadsheetCell(v) : v;
    }
    return out;
  });
  const ws = XLSX.utils.json_to_sheet(sanitized);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function buildCsvResponse(
  headers: string[],
  rows: unknown[][],
  filename: string
) {
  const csvLines = [
    headers.map(toCsvCell).join(","),
    ...rows.map((r) => r.map(toCsvCell).join(",")),
  ];
  return new NextResponse(csvLines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const exportType = (searchParams.get("type") || "receipts").toLowerCase();
  const format = (searchParams.get("format") || "csv").toLowerCase();
  const status = (searchParams.get("status") || "ALL").toUpperCase();
  const q = searchParams.get("q")?.trim() || "";
  const ledgerType = (searchParams.get("ledgerType") || "ALL").toUpperCase();
  const customerId = searchParams.get("customerId")?.trim() || "";

  if (exportType === "receipts" || exportType === "zip") {
    const where: Record<string, unknown> = {};
    if (status && status !== "ALL") {
      where.status = status;
    } else {
      where.status = { not: "WITHDRAWN" };
    }
    if (q) {
      where.OR = [
        { billNumber: { contains: q, mode: "insensitive" } },
        {
          customer: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              { id: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      ];
    }

    const receipts = await prisma.purchaseReceipt.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
      },
      orderBy: [{ customer: { name: "asc" } }, { createdAt: "desc" }],
      take: exportType === "zip" ? 200 : 2000,
    });

    if (exportType === "zip") {
      const entries: ZipEntryInput[] = [];
      for (const r of receipts) {
        if (!r.filePath) continue;
        try {
          const abs = resolveSafeReceiptAbsPath(r.filePath);
          const data = await readFile(abs);
          const ext = path.extname(r.filePath) || ".bin";
          const safeCust = r.customer.name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 24);
          const safeBill = r.billNumber.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 24);
          entries.push({
            name: `${safeCust}_${safeBill}_${r.id.slice(-6)}${ext}`,
            data,
          });
        } catch {
          // Skip missing file on disk
        }
      }
      const zipBuf = buildZipBuffer(entries);
      return new NextResponse(new Uint8Array(zipBuf), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="receipts-${status.toLowerCase()}.zip"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    const mapped = receipts.map((r) => ({
      ReceiptID: r.id,
      CustomerName: r.customer.name,
      Phone: r.customer.phone,
      BillNumber: r.billNumber,
      PurchaseDate: r.purchaseDate.toISOString().slice(0, 10),
      UploadedDate: r.createdAt.toISOString().slice(0, 10),
      ClaimedAmount: toNum(r.claimedAmount),
      ApprovedAmount: r.approvedAmount !== null ? toNum(r.approvedAmount) : "",
      Status: r.status,
      PointsAwarded: r.pointsAwarded ?? "",
      Attempts: r.attemptCount,
      Reviewer: r.reviewedByName ?? "",
      ReviewNote: r.rejectionReason ?? "",
      FileReference: r.imageUrl,
    }));

    if (format === "xlsx") {
      return buildXlsxResponse(mapped, "Receipts", `rewards-receipts-${status.toLowerCase()}.xlsx`);
    }
    const headers = Object.keys(mapped[0] || {
      ReceiptID: "",
      CustomerName: "",
      Phone: "",
      BillNumber: "",
      PurchaseDate: "",
      UploadedDate: "",
      ClaimedAmount: "",
      ApprovedAmount: "",
      Status: "",
      PointsAwarded: "",
      Attempts: "",
      Reviewer: "",
      ReviewNote: "",
      FileReference: "",
    });
    return buildCsvResponse(
      headers,
      mapped.map((m) => Object.values(m)),
      `rewards-receipts-${status.toLowerCase()}.csv`
    );
  }

  if (exportType === "ledger") {
    const where: Record<string, unknown> = {};
    if (["EARN", "REDEEM", "ADJUST", "EXPIRE"].includes(ledgerType)) {
      where.type = ledgerType;
    }
    if (customerId) {
      where.customerId = customerId;
    }
    if (q) {
      where.customer = {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { id: { contains: q, mode: "insensitive" } },
        ],
      };
    }
    const txRows = await prisma.rewardTransaction.findMany({
      where,
      include: {
        customer: { select: { name: true, phone: true } },
        receipt: { select: { billNumber: true } },
        sale: { select: { invoiceNumber: true } },
      },
      orderBy: [{ customer: { name: "asc" } }, { createdAt: "desc" }],
      take: 3000,
    });
    const mapped = txRows.map((t) => ({
      Date: t.createdAt.toISOString(),
      Customer: t.customer.name,
      Phone: t.customer.phone,
      Type: t.type,
      Points: t.points,
      Reason: t.reason,
      Reference: t.receipt
        ? `Receipt #${t.receipt.billNumber}`
        : t.sale
        ? `Invoice ${t.sale.invoiceNumber}`
        : "",
      By: t.createdByName ?? "System",
    }));
    if (format === "xlsx") {
      return buildXlsxResponse(mapped, "Ledger", "rewards-ledger.xlsx");
    }
    const headers = ["Date", "Customer", "Phone", "Type", "Points", "Reason", "Reference", "By"];
    return buildCsvResponse(
      headers,
      mapped.map((m) => Object.values(m)),
      "rewards-ledger.csv"
    );
  }

  if (exportType === "customers") {
    const customerWhere: Record<string, unknown> = { category: "REGULAR" };
    if (q) {
      customerWhere.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { id: { contains: q, mode: "insensitive" } },
      ];
    }
    const customers = await prisma.customer.findMany({
      where: customerWhere,
      include: {
        rewardAccount: true,
        _count: { select: { purchaseReceipts: true, sales: true } },
      },
      orderBy: { name: "asc" },
    });
    const mapped = customers.map((c) => ({
      CustomerID: c.id,
      Name: c.name,
      Phone: c.phone,
      PointsBalance: c.rewardAccount?.pointsBalance ?? 0,
      LifetimePoints: c.rewardAccount?.lifetimePoints ?? 0,
      ReceiptsCount: c._count.purchaseReceipts,
      BillsCount: c._count.sales,
    }));
    if (format === "xlsx") {
      return buildXlsxResponse(mapped, "CustomerBalances", "rewards-customer-balances.xlsx");
    }
    const headers = [
      "CustomerID",
      "Name",
      "Phone",
      "PointsBalance",
      "LifetimePoints",
      "ReceiptsCount",
      "BillsCount",
    ];
    return buildCsvResponse(
      headers,
      mapped.map((m) => Object.values(m)),
      "rewards-customer-balances.csv"
    );
  }

  return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
}
