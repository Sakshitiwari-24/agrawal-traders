import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import {
  restoreInvoiceTx,
  softDeleteInvoiceTx,
  updateInvoiceTx,
} from "@/lib/invoice-service";
import { prisma } from "@/lib/prisma";

const editSaleSchema = z.object({
  customerId: z.string().nullable().optional(),
  customerName: z.string().trim().min(1).optional(),
  customerPhone: z.string().nullable().optional(),
  paymentMode: z.string().optional(),
  discountAmount: z.coerce.number().min(0).optional(),
  paidAmount: z.coerce.number().min(0).optional(),
  notes: z.string().max(1000).nullable().optional(),
  createdAt: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().min(0),
        discount: z.coerce.number().min(0).optional(),
        gstPercent: z.coerce.number().min(0).max(100).optional(),
      })
    )
    .min(1, "At least one item is required"),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (
    !session?.user ||
    (session.user.role !== "ADMIN" && session.user.role !== "CASHIER")
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const invoice = await prisma.sale.findUnique({
    where: { id },
    include: {
      items: true,
      quotation: { select: { id: true, quotationNumber: true } },
    },
  });

  if (!invoice || (invoice.deletedAt && session.user.role !== "ADMIN")) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return NextResponse.json({ invoice: serializeDecimals(invoice) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));

  if (body.action === "restore") {
    try {
      const invoice = await prisma.$transaction((tx) =>
        restoreInvoiceTx(tx, id, {
          id: session.user.id,
          name: session.user.name,
        })
      );
      return NextResponse.json({ invoice });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to restore invoice" },
        { status: 400 }
      );
    }
  }

  const parsed = editSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid sale edit input" },
      { status: 400 }
    );
  }

  try {
    const invoice = await prisma.$transaction((tx) =>
      updateInvoiceTx(tx, id, parsed.data, {
        id: session.user.id,
        name: session.user.name,
      })
    );
    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update invoice" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (reason.length < 3) {
    return NextResponse.json(
      { error: "Deletion reason (min 3 characters) is required." },
      { status: 400 }
    );
  }

  try {
    const invoice = await prisma.$transaction((tx) =>
      softDeleteInvoiceTx(tx, id, reason, {
        id: session.user.id,
        name: session.user.name,
      })
    );
    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete invoice" },
      { status: 400 }
    );
  }
}
