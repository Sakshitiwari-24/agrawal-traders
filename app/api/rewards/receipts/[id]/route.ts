import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  calculateEarnedPoints,
  calculateExpiryDate,
} from "@/lib/rewards";
import {
  getOrCreateRewardSettings,
  recordRewardTransaction,
} from "@/lib/rewards-server";

const approveSchema = z.object({
  action: z.literal("approve"),
  approvedAmount: z.coerce.number().positive("Approved amount must be positive"),
  pointsAwarded: z.coerce.number().int().min(0).optional(),
});

const rejectSchema = z.object({
  action: z.literal("reject"),
  rejectionReason: z
    .string()
    .trim()
    .min(3, "Rejection reason (min 3 chars) is required"),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));

  if (body.action === "approve") {
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid approval data" },
        { status: 400 }
      );
    }

    try {
      const outcome = await prisma.$transaction(async (tx) => {
        const receipt = await tx.purchaseReceipt.findUnique({
          where: { id },
          include: { customer: true },
        });
        if (!receipt) {
          throw new Error("Receipt not found");
        }
        if (receipt.status !== "PENDING") {
          throw new Error(`Receipt has already been ${receipt.status}`);
        }
        if (receipt.customer.category !== "REGULAR") {
          throw new Error("Only REGULAR customers can earn reward points");
        }

        const settings = await getOrCreateRewardSettings(tx);
        const approvedAmount =
          Math.round(parsed.data.approvedAmount * 100) / 100;
        const autoPoints = calculateEarnedPoints(approvedAmount, settings);
        const finalPoints =
          parsed.data.pointsAwarded !== undefined
            ? parsed.data.pointsAwarded
            : autoPoints;

        const updatedReceipt = await tx.purchaseReceipt.update({
          where: { id: receipt.id },
          data: {
            status: "APPROVED",
            approvedAmount,
            pointsAwarded: finalPoints,
            reviewedById: session.user.id,
            reviewedByName: session.user.name || "Admin",
            reviewedAt: new Date(),
            rejectionReason: null,
          },
        });

        let account = {
          pointsBalance: 0,
          lifetimePoints: 0,
        };

        if (finalPoints > 0) {
          const expiresAt = calculateExpiryDate(
            new Date(),
            settings.expiryMonths
          );
          const recorded = await recordRewardTransaction(tx, {
            customerId: receipt.customerId,
            type: "EARN",
            points: finalPoints,
            reason: `Approved receipt #${receipt.billNumber} (₹${approvedAmount})`,
            relatedReceiptId: receipt.id,
            expiresAt,
            createdById: session.user.id,
            createdByName: session.user.name || "Admin",
          });
          account = recorded.account;
        }

        return {
          receipt: updatedReceipt,
          customerName: receipt.customer.name,
          finalPoints,
          approvedAmount,
          account,
          previousClaimed: toNum(receipt.claimedAmount),
        };
      });

      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "RECEIPT_APPROVE",
        entity: "PurchaseReceipt",
        entityId: id,
        details: `Approved receipt #${outcome.receipt.billNumber} for ${outcome.customerName}: ₹${outcome.approvedAmount} (claimed ₹${outcome.previousClaimed}), awarded ${outcome.finalPoints} pts`,
      });

      return NextResponse.json({
        receipt: serializeDecimals(outcome.receipt),
        account: outcome.account,
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Failed to approve receipt",
        },
        { status: 400 }
      );
    }
  }

  if (body.action === "reject") {
    const parsed = rejectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid rejection reason" },
        { status: 400 }
      );
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        const receipt = await tx.purchaseReceipt.findUnique({
          where: { id },
          include: { customer: true },
        });
        if (!receipt) {
          throw new Error("Receipt not found");
        }
        if (receipt.status !== "PENDING") {
          throw new Error(`Receipt has already been ${receipt.status}`);
        }
        const updated = await tx.purchaseReceipt.update({
          where: { id: receipt.id },
          data: {
            status: "REJECTED",
            approvedAmount: 0,
            pointsAwarded: 0,
            rejectionReason: parsed.data.rejectionReason,
            reviewedById: session.user.id,
            reviewedByName: session.user.name || "Admin",
            reviewedAt: new Date(),
          },
        });
        return { updated, customerName: receipt.customer.name };
      });

      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "RECEIPT_REJECT",
        entity: "PurchaseReceipt",
        entityId: id,
        details: `Rejected receipt #${result.updated.billNumber} for ${result.customerName}: ${parsed.data.rejectionReason}`,
      });

      return NextResponse.json({
        receipt: serializeDecimals(result.updated),
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Failed to reject receipt",
        },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
