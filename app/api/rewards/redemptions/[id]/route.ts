import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  recomputeRewardAccount,
  recordRewardTransaction,
} from "@/lib/rewards-server";

type ActionType = "APPROVE" | "REJECT" | "FULFIL" | "CANCEL";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    action?: ActionType;
    adminNote?: string;
    fulfilledInvoiceId?: string | null;
  } | null;

  if (!body || !["APPROVE", "REJECT", "FULFIL", "CANCEL"].includes(String(body.action))) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const action = body.action as ActionType;
  const adminNote = typeof body.adminNote === "string" ? body.adminNote.trim().slice(0, 400) : "";
  const fulfilledInvoiceId =
    typeof body.fulfilledInvoiceId === "string" && body.fulfilledInvoiceId.trim()
      ? body.fulfilledInvoiceId.trim()
      : null;

  if (action === "REJECT" && adminNote.length < 3) {
    return NextResponse.json(
      { error: "Please provide a rejection reason (at least 3 characters)." },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.rewardRedemption.findUnique({
        where: { id },
        include: { customer: { select: { id: true, name: true, category: true } } },
      });

      if (!existing) {
        throw new Error("NOT_FOUND:Redemption request not found.");
      }

      if (action === "APPROVE") {
        if (existing.status !== "PENDING") {
          throw new Error(`Cannot approve a ${existing.status} redemption request.`);
        }
        const row = await tx.rewardRedemption.update({
          where: { id },
          data: {
            status: "APPROVED",
            processedAt: new Date(),
            processedById: session.user.id,
            adminNote: adminNote || existing.adminNote,
          },
        });
        await logAudit({
          userId: session.user.id,
          userName: session.user.name,
          action: "REWARD_REDEEM_APPROVE",
          entity: "RewardRedemption",
          entityId: id,
          details: `Approved ${existing.points} pts redemption for ${existing.customer.name} (was ${existing.status})`,
        });
        return row;
      }

      if (action === "REJECT" || action === "CANCEL") {
        if (existing.status !== "PENDING" && existing.status !== "APPROVED") {
          throw new Error(
            `Cannot ${action.toLowerCase()} a ${existing.status} redemption request.`
          );
        }
        const nextStatus = action === "REJECT" ? "REJECTED" : "CANCELLED";
        const row = await tx.rewardRedemption.update({
          where: { id },
          data: {
            status: nextStatus,
            processedAt: new Date(),
            processedById: session.user.id,
            adminNote: adminNote || existing.adminNote,
          },
        });
        await logAudit({
          userId: session.user.id,
          userName: session.user.name,
          action: `REWARD_REDEEM_${nextStatus}`,
          entity: "RewardRedemption",
          entityId: id,
          details: `${nextStatus} ${existing.points} pts redemption for ${existing.customer.name} (was ${existing.status}; note: ${row.adminNote || "-"})`,
        });
        return row;
      }

      // FULFIL
      if (existing.status !== "PENDING" && existing.status !== "APPROVED") {
        throw new Error(`Cannot fulfil a ${existing.status} redemption request.`);
      }
      if (existing.customer.category !== "REGULAR") {
        throw new Error("Customer is no longer REGULAR; cannot fulfil redemption.");
      }

      const duplicateLedger = await tx.rewardTransaction.findFirst({
        where: { relatedRedemptionId: existing.id },
        select: { id: true },
      });
      if (duplicateLedger) {
        throw new Error("This redemption has already been deducted from the ledger.");
      }

      const account = await recomputeRewardAccount(tx, existing.customerId);
      if (account.pointsBalance < existing.points) {
        throw new Error(
          `Customer balance (${account.pointsBalance}) is below requested ${existing.points} points.`
        );
      }

      if (fulfilledInvoiceId) {
        const sale = await tx.sale.findFirst({
          where: { id: fulfilledInvoiceId, deletedAt: null },
          select: { id: true },
        });
        if (!sale) {
          throw new Error("Linked invoice not found or deleted.");
        }
      }

      const row = await tx.rewardRedemption.update({
        where: { id },
        data: {
          status: "FULFILLED",
          processedAt: new Date(),
          processedById: session.user.id,
          adminNote: adminNote || existing.adminNote,
          fulfilledInvoiceId,
        },
      });

      await recordRewardTransaction(tx, {
        customerId: existing.customerId,
        type: "REDEEM",
        points: -existing.points,
        reason: `Reward redemption fulfilled (${existing.points} pts = ₹${Number(
          existing.rupeeValue
        ).toFixed(2)})`,
        relatedRedemptionId: existing.id,
        relatedSaleId: fulfilledInvoiceId,
        createdById: session.user.id,
        createdByName: session.user.name,
      });

      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "REWARD_REDEEM_FULFIL",
        entity: "RewardRedemption",
        entityId: id,
        details: `Fulfilled ${existing.points} pts redemption for ${existing.customer.name} (was ${existing.status})`,
      });

      return row;
    });

    return NextResponse.json({ redemption: serializeDecimals(updated) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update redemption";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
