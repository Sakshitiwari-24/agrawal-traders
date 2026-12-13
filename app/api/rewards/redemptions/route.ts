import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getLockedRedemptionPoints,
  getOrCreateRewardSettings,
  recomputeRewardAccount,
  resolveCustomerForUser,
} from "@/lib/rewards-server";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);

  if (session.user.role === "ADMIN") {
    const status = searchParams.get("status")?.toUpperCase() || "ALL";
    const q = searchParams.get("q")?.trim() || "";
    const from = searchParams.get("from")?.trim() || "";
    const to = searchParams.get("to")?.trim() || "";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize")) || 25));

    const where: Record<string, unknown> = {};
    if (status && status !== "ALL") {
      where.status = status;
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
    if (from || to) {
      const requestedAt: Record<string, Date> = {};
      if (from) requestedAt.gte = new Date(`${from}T00:00:00.000Z`);
      if (to) requestedAt.lte = new Date(`${to}T23:59:59.999Z`);
      where.requestedAt = requestedAt;
    }

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [total, redemptions, pendingAgg, fulfilledMonthAgg, settings] =
      await Promise.all([
        prisma.rewardRedemption.count({ where }),
        prisma.rewardRedemption.findMany({
          where,
          include: {
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
                category: true,
                rewardAccount: { select: { pointsBalance: true, lifetimePoints: true } },
              },
            },
            fulfilledInvoice: { select: { id: true, invoiceNumber: true } },
          },
          orderBy: [{ requestedAt: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.rewardRedemption.aggregate({
          where: { status: "PENDING" },
          _count: { id: true },
          _sum: { points: true },
        }),
        prisma.rewardRedemption.aggregate({
          where: { status: "FULFILLED", processedAt: { gte: monthStart } },
          _count: { id: true },
          _sum: { points: true },
        }),
        getOrCreateRewardSettings(),
      ]);

    const uniqueCustIds = Array.from(new Set(redemptions.map((r) => r.customerId)));
    const [redeemedByCustomer, lockedByCustomer, totalFulfilledAgg] =
      await Promise.all([
        uniqueCustIds.length
          ? prisma.rewardTransaction.groupBy({
              by: ["customerId"],
              where: { customerId: { in: uniqueCustIds }, type: "REDEEM" },
              _sum: { points: true },
            })
          : Promise.resolve([]),
        uniqueCustIds.length
          ? prisma.rewardRedemption.groupBy({
              by: ["customerId"],
              where: {
                customerId: { in: uniqueCustIds },
                status: { in: ["PENDING", "APPROVED"] },
              },
              _sum: { points: true },
            })
          : Promise.resolve([]),
        prisma.rewardRedemption.aggregate({
          where: { status: "FULFILLED" },
          _sum: { points: true },
        }),
      ]);

    const usedMap = new Map(
      redeemedByCustomer.map((g) => [g.customerId, Math.abs(g._sum.points ?? 0)])
    );
    const lockedMap = new Map(
      lockedByCustomer.map((g) => [g.customerId, Math.max(0, g._sum.points ?? 0)])
    );

    const enrichedRedemptions = redemptions.map((r) => {
      const totalBalance = r.customer.rewardAccount?.pointsBalance ?? 0;
      const lockedPts = lockedMap.get(r.customerId) ?? 0;
      const leftPoints = Math.max(0, totalBalance - lockedPts);
      const usedPoints = usedMap.get(r.customerId) ?? 0;
      return {
        ...r,
        customerStats: {
          totalBalance,
          lockedPoints: lockedPts,
          leftPoints,
          usedPoints,
        },
      };
    });

    return NextResponse.json({
      redemptions: serializeDecimals(enrichedRedemptions),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      summary: {
        pendingCount: pendingAgg._count.id,
        pendingPoints: pendingAgg._sum.points ?? 0,
        fulfilledThisMonthCount: fulfilledMonthAgg._count.id,
        fulfilledThisMonthPoints: fulfilledMonthAgg._sum.points ?? 0,
        totalPointsUsed: totalFulfilledAgg._sum.points ?? 0,
      },
      settings,
    });
  }

  if (session.user.role === "CUSTOMER") {
    const customer = await resolveCustomerForUser(session.user);
    if (!customer || customer.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Redemptions are available for REGULAR customers only." },
        { status: 403 }
      );
    }

    const [redemptions, account, lockedPoints, settings] = await Promise.all([
      prisma.rewardRedemption.findMany({
        where: { customerId: customer.id },
        include: {
          fulfilledInvoice: { select: { id: true, invoiceNumber: true } },
        },
        orderBy: { requestedAt: "desc" },
        take: 50,
      }),
      recomputeRewardAccount(prisma, customer.id),
      getLockedRedemptionPoints(prisma, customer.id),
      getOrCreateRewardSettings(),
    ]);

    return NextResponse.json({
      redemptions: serializeDecimals(redemptions),
      pointsBalance: account.pointsBalance,
      lockedPoints,
      availablePoints: Math.max(0, account.pointsBalance - lockedPoints),
      settings,
    });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = session.user.role === "ADMIN";
  const isCustomer = session.user.role === "CUSTOMER";
  if (!isAdmin && !isCustomer) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`redeem:${session.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many redemption requests. Please wait a moment." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    customerId?: string;
    points?: number;
    customerNote?: string;
  } | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const requestedPoints = Math.trunc(Number(body.points));
  if (!Number.isFinite(requestedPoints) || requestedPoints <= 0) {
    return NextResponse.json(
      { error: "Points to redeem must be a positive whole number." },
      { status: 400 }
    );
  }

  const customerNote =
    typeof body.customerNote === "string" ? body.customerNote.trim().slice(0, 300) : "";

  let targetCustomerId = "";
  if (isCustomer) {
    const resolved = await resolveCustomerForUser(session.user);
    if (!resolved || resolved.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Only REGULAR customers can redeem reward points." },
        { status: 403 }
      );
    }
    targetCustomerId = resolved.id;
  } else {
    targetCustomerId = String(body.customerId || "").trim();
    if (!targetCustomerId) {
      return NextResponse.json(
        { error: "customerId is required for walk-in redemption." },
        { status: 400 }
      );
    }
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const settings = await getOrCreateRewardSettings(tx);
      if (!settings.isEnabled) {
        throw new Error("Rewards program is currently disabled.");
      }

      const customer = await tx.customer.findUnique({
        where: { id: targetCustomerId },
        select: { id: true, name: true, category: true },
      });
      if (!customer) {
        throw new Error("Customer not found.");
      }
      if (customer.category !== "REGULAR") {
        throw new Error("Only REGULAR customers are eligible for reward redemptions.");
      }

      if (requestedPoints < settings.minPointsToRedeem) {
        throw new Error(
          `Minimum ${settings.minPointsToRedeem} points required to redeem.`
        );
      }

      const [account, lockedPoints] = await Promise.all([
        recomputeRewardAccount(tx, customer.id),
        getLockedRedemptionPoints(tx, customer.id),
      ]);
      const availablePoints = Math.max(0, account.pointsBalance - lockedPoints);

      if (requestedPoints > availablePoints) {
        throw new Error(
          `Insufficient available points. Balance: ${account.pointsBalance}, Reserved in pending requests: ${lockedPoints}, Available: ${availablePoints}.`
        );
      }

      const rupeeValue = Number(
        (requestedPoints * settings.pointValueInRupees).toFixed(2)
      );

      const redemption = await tx.rewardRedemption.create({
        data: {
          customerId: customer.id,
          points: requestedPoints,
          rupeeValue,
          status: "PENDING",
          customerNote: customerNote || null,
          adminNote: isAdmin
            ? `Walk-in request created by ${session.user.name || "Admin"}`
            : null,
        },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      await logAudit({
        userId: session.user.id,
        userName: session.user.name,
        action: "REWARD_REDEEM_REQUEST",
        entity: "RewardRedemption",
        entityId: redemption.id,
        details: `${customer.name} requested ${requestedPoints} pts (₹${rupeeValue})`,
      });

      return redemption;
    });

    return NextResponse.json(
      { redemption: serializeDecimals(created) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create redemption request" },
      { status: 400 }
    );
  }
}
