import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  getOrCreateRewardSettings,
  resolveCustomerForUser,
} from "@/lib/rewards-server";

const updateSchema = z.object({
  isEnabled: z.boolean(),
  pointsPerRupee: z.coerce.number().min(0).max(10),
  pointValueInRupees: z.coerce.number().min(0.01).max(1000),
  minPointsToRedeem: z.coerce.number().int().min(0).max(100000),
  maxRedeemPercentPerBill: z.coerce.number().min(0).max(100),
  expiryMonths: z.coerce.number().int().min(0).max(120),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === "CUSTOMER") {
    const cust = await resolveCustomerForUser(session.user);
    if (!cust || cust.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Rewards are only enabled for REGULAR customers." },
        { status: 403 }
      );
    }
  }

  const settings = await getOrCreateRewardSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reward settings" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  await prisma.rewardSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      isEnabled: d.isEnabled,
      pointsPerRupee: d.pointsPerRupee,
      pointValueInRupees: d.pointValueInRupees,
      minPointsToRedeem: d.minPointsToRedeem,
      maxRedeemPercentPerBill: d.maxRedeemPercentPerBill,
      expiryMonths: d.expiryMonths,
    },
    update: {
      isEnabled: d.isEnabled,
      pointsPerRupee: d.pointsPerRupee,
      pointValueInRupees: d.pointValueInRupees,
      minPointsToRedeem: d.minPointsToRedeem,
      maxRedeemPercentPerBill: d.maxRedeemPercentPerBill,
      expiryMonths: d.expiryMonths,
    },
  });

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "REWARD_SETTINGS_UPDATE",
    entity: "RewardSettings",
    entityId: "default",
    details: `Enabled=${d.isEnabled}, pointsPerRupee=${d.pointsPerRupee}, ₹/pt=${d.pointValueInRupees}, min=${d.minPointsToRedeem}, max%=${d.maxRedeemPercentPerBill}, expiry=${d.expiryMonths}m`,
  });

  const settings = await getOrCreateRewardSettings();
  return NextResponse.json({ settings });
}
