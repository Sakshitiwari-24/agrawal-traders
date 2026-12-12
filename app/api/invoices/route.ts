import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { createInvoiceTx, voidInvoiceTx } from "@/lib/invoice-service";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quotationItemId: z.string().optional(),
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().min(0).optional(),
        discount: z.coerce.number().min(0).optional(),
      })
    )
    .min(1, "Cart is empty"),
  customerId: z.string().nullable().optional(),
  customerName: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  quotationId: z.string().nullable().optional(),
  sourceQuotationId: z.string().nullable().optional(),
  source: z.enum(["POS", "BILLING", "QUOTATION", "HISTORY"]).optional(),
  notes: z.string().max(1000).nullable().optional(),
  paymentMode: z.string().optional(),
  discountAmount: z.coerce.number().min(0).optional(),
  pointsToRedeem: z.coerce.number().int().min(0).optional(),
  paidAmount: z.union([z.coerce.number().min(0), z.literal("")]).optional(),
  createdAt: z.string().optional(),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const status = searchParams.get("status")?.toUpperCase() || "";
  const source = searchParams.get("source")?.toUpperCase() || "";
  const from = searchParams.get("from")?.trim() || "";
  const to = searchParams.get("to")?.trim() || "";
  const includeDeleted =
    session.user.role === "ADMIN" &&
    searchParams.get("includeDeleted") === "true";
  const paginate = searchParams.has("page") || searchParams.has("pageSize");
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(searchParams.get("pageSize")) || 25)
  );

  const where: Record<string, unknown> = {};

  if (!includeDeleted) {
    where.deletedAt = null;
  }

  if (session.user.role === "CUSTOMER") {
    if (session.user.email) {
      where.customer = { email: session.user.email };
    } else {
      return NextResponse.json({ invoices: [], totalCount: 0 });
    }
  }

  if (status && status !== "ALL") {
    where.status = status;
  }
  if (source && source !== "ALL") {
    where.source = source;
  }
  if (from || to) {
    const createdAt: { gte?: Date; lte?: Date } = {};
    if (from) createdAt.gte = new Date(`${from}T00:00:00.000Z`);
    if (to) createdAt.lte = new Date(`${to}T23:59:59.999Z`);
    where.createdAt = createdAt;
  }
  if (q) {
    where.OR = [
      { invoiceNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { customerPhone: { contains: q, mode: "insensitive" } },
    ];
  }

  const [sales, totalCount, agg] = await Promise.all([
    prisma.sale.findMany({
      where,
      include: {
        items: true,
        quotation: { select: { id: true, quotationNumber: true } },
      },
      orderBy: { createdAt: "desc" },
      ...(paginate ? { skip: (page - 1) * pageSize, take: pageSize } : {}),
    }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({
      where: { ...where, deletedAt: null, status: { not: "VOID" } },
      _sum: {
        subtotal: true,
        gstAmount: true,
        grandTotal: true,
        paidAmount: true,
      },
    }),
  ]);

  return NextResponse.json({
    invoices: serializeDecimals(sales),
    totalCount,
    page,
    pageSize,
    totals: {
      subtotal: toNum(agg._sum.subtotal),
      gstAmount: toNum(agg._sum.gstAmount),
      grandTotal: toNum(agg._sum.grandTotal),
      paidAmount: toNum(agg._sum.paidAmount),
    },
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (
    !session?.user ||
    (session.user.role !== "ADMIN" && session.user.role !== "CASHIER")
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const raw = await request.json().catch(() => ({}));
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid sale payload" },
      { status: 400 }
    );
  }

  try {
    const sale = await prisma.$transaction((tx) =>
      createInvoiceTx(tx, parsed.data, {
        id: session.user.id,
        name: session.user.name,
      })
    );

    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "SALE_CREATE",
      entity: "Sale",
      entityId: sale.id,
      details: `Created invoice ${sale.invoiceNumber} (${sale.source}) for ${
        sale.customerName
      } — Total ₹${toNum(sale.grandTotal)} (${sale.paymentMode})`,
    });
    logger.info("sale.created", `Invoice ${sale.invoiceNumber} created`, {
      saleId: sale.id,
      grandTotal: toNum(sale.grandTotal),
    });

    return NextResponse.json(
      { invoice: serializeDecimals(sale) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create sale" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (!body.id) {
    return NextResponse.json({ error: "Invoice id is required" }, { status: 400 });
  }

  try {
    const sale = await prisma.$transaction((tx) =>
      voidInvoiceTx(
        tx,
        String(body.id),
        String(body.reason || "Voided by Admin"),
        { id: session.user.id, name: session.user.name }
      )
    );
    return NextResponse.json({ invoice: sale });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to void invoice" },
      { status: 400 }
    );
  }
}
