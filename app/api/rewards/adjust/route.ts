import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  calculateExpiryDate,
} from "@/lib/rewards";
import {
  getOrCreateRewardSettings,
  recomputeRewardAccount,
  recordRewardTransaction,
} from "@/lib/rewards-server";

const adjustSchema = z.object({
  customerId: z.string().min(1),
  points: z.coerce
    .number()
    .int("Points must be a whole number")
    .refine((v) => v !== 0, "Points adjustment cannot be 0"),
  reason: z.string().trim().min(3, "Reason (min 3 chars) is required"),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = adjustSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid adjustment" },
      { status: 400 }
    );
  }

  const { customerId, points, reason } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUniqueOrThrow({
        where: { id: customerId },
      });
      if (customer.category !== "REGULAR") {
        throw new Error(
          "Points adjustments are only available for REGULAR customers."
        );
      }

      const current = await recomputeRewardAccount(tx, customerId);
      if (points < 0 && current.pointsBalance + points < 0) {
        throw new Error(
          `Cannot deduct ${Math.abs(points)} pts: current balance is ${current.pointsBalance} pts.`
        );
      }

      const settings = await getOrCreateRewardSettings(tx);
      const expiresAt =
        points > 0
          ? calculateExpiryDate(new Date(), settings.expiryMonths)
          : null;

      const recorded = await recordRewardTransaction(tx, {
        customerId,
        type: "ADJUST",
        points,
        reason,
        expiresAt,
        createdById: session.user.id,
        createdByName: session.user.name || "Admin",
      });

      return { ...recorded, customerName: customer.name };
    });

    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "REWARD_MANUAL_ADJUST",
      entity: "RewardTransaction",
      entityId: result.transaction.id,
      details: `${points > 0 ? `+${points}` : points} pts for ${result.customerName} (New balance: ${result.account.pointsBalance}). Reason: ${reason}`,
    });

    return NextResponse.json({
      transaction: serializeDecimals(result.transaction),
      account: result.account,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to adjust points",
      },
      { status: 400 }
    );
  }
}
