import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

const VALID_TYPES = new Set(["IN", "OUT", "ADJUST"]);

const cancelSchema = z.object({
  id: z.string().min(1, "Movement id is required"),
  reason: z.string().trim().min(3, "Cancellation reason (min 3 chars) is required"),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type")?.toUpperCase() ?? "";
  const where = VALID_TYPES.has(typeParam) ? { type: typeParam } : {};

  const movements = await prisma.stockMovement.findMany({
    where,
    take: 200,
    orderBy: { createdAt: "desc" },
    include: {
      product: { select: { name: true, sku: true, unit: true } },
      user: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ movements: serializeDecimals(movements) });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const existing = await prisma.stockMovement.findUnique({
    where: { id: parsed.data.id },
    include: { product: { select: { name: true, sku: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Stock movement not found" }, { status: 404 });
  }
  if (existing.isCancelled) {
    return NextResponse.json(
      { error: "Stock movement is already cancelled" },
      { status: 400 }
    );
  }

  const updated = await prisma.stockMovement.update({
    where: { id: existing.id },
    data: {
      isCancelled: true,
      cancelReason: parsed.data.reason,
    },
    include: {
      product: { select: { name: true, sku: true, unit: true } },
      user: { select: { name: true, email: true } },
    },
  });

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "STOCK_MOVEMENT_CANCEL",
    entity: "StockMovement",
    entityId: updated.id,
    details: `Cancelled ${updated.type} (${updated.quantity} ${updated.product.sku}) — Reason: ${parsed.data.reason}`,
  });

  return NextResponse.json({ movement: serializeDecimals(updated) });
}
