import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

const CATEGORIES = ["REGULAR", "OTHER", "DEALER"] as const;

const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required"),
  phone: z.string().trim().min(6, "Valid phone number is required"),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().optional().nullable(),
  gstin: z.string().trim().optional().nullable(),
  category: z.enum(CATEGORIES, {
    message: "Customer category (REGULAR, OTHER, DEALER) is required",
  }),
  dealerDiscountPercent: z.coerce.number().min(0).max(100).optional(),
  creditLimit: z.coerce.number().min(0).nullable().optional(),
  createLogin: z.boolean().optional(),
  loginPassword: z.string().optional(),
});

const editCustomerSchema = createCustomerSchema.extend({
  action: z.literal("edit"),
  id: z.string().min(1),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (
    !session?.user ||
    (session.user.role !== "ADMIN" && session.user.role !== "CASHIER")
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const catParam = searchParams.get("category")?.toUpperCase() ?? "";
  const where =
    catParam === "REGULAR" || catParam === "OTHER" || catParam === "DEALER"
      ? { category: catParam }
      : {};

  const customers = await prisma.customer.findMany({
    where,
    include: {
      payments: { orderBy: { createdAt: "desc" }, take: 10 },
      rewardAccount: true,
      user: { select: { id: true, email: true } },
      _count: { select: { sales: true, purchaseReceipts: true } },
    },
    orderBy: [{ udhaarBalance: "desc" }, { name: "asc" }],
  });

  return NextResponse.json({ customers: serializeDecimals(customers) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const raw = await request.json().catch(() => ({}));
  const parsed = createCustomerSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid customer input" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const email = data.email ? data.email.toLowerCase() : null;

  if (data.createLogin) {
    if (data.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Customer portal login is only available for REGULAR customers." },
        { status: 400 }
      );
    }
    if (!email) {
      return NextResponse.json(
        { error: "Email is required to create a customer portal login." },
        { status: 400 }
      );
    }
    if (!data.loginPassword || data.loginPassword.length < 8) {
      return NextResponse.json(
        { error: "Login password must be at least 8 characters." },
        { status: 400 }
      );
    }
  }

  try {
    const customer = await prisma.$transaction(async (tx) => {
      let linkedUserId: string | null = null;

      if (data.createLogin && email && data.loginPassword) {
        const existingUser = await tx.user.findUnique({ where: { email } });
        if (existingUser) {
          if (existingUser.role !== "CUSTOMER") {
            throw new Error(
              "A staff/admin user already exists with this email address."
            );
          }
          linkedUserId = existingUser.id;
        } else {
          const passwordHash = await bcrypt.hash(data.loginPassword, 12);
          const createdUser = await tx.user.create({
            data: {
              name: data.name,
              email,
              passwordHash,
              role: "CUSTOMER",
              phone: data.phone,
            },
          });
          linkedUserId = createdUser.id;
        }
      }

      const created = await tx.customer.create({
        data: {
          name: data.name,
          phone: data.phone,
          email,
          address: data.address || null,
          gstin: data.gstin || null,
          category: data.category,
          dealerDiscountPercent:
            data.category === "DEALER"
              ? Number(data.dealerDiscountPercent ?? 0)
              : 0,
          creditLimit:
            data.category === "DEALER" &&
            data.creditLimit !== undefined &&
            data.creditLimit !== null
              ? Number(data.creditLimit)
              : null,
          userId: linkedUserId,
        },
        include: {
          rewardAccount: true,
          user: { select: { id: true, email: true } },
        },
      });

      if (created.category === "REGULAR") {
        await tx.rewardAccount.create({
          data: { customerId: created.id, pointsBalance: 0, lifetimePoints: 0 },
        });
      }

      return created;
    });

    await logAudit({
      userId: session.user.id,
      userName: session.user.name,
      action: "CUSTOMER_CREATE",
      entity: "Customer",
      entityId: customer.id,
      details: `Created ${customer.category} customer ${customer.name} (${customer.phone})`,
    });

    return NextResponse.json(
      { customer: serializeDecimals(customer) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create customer",
      },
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

  if (body.action === "edit") {
    const parsed = editCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customer update" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email ? data.email.toLowerCase() : null;

    if (data.createLogin) {
      if (data.category !== "REGULAR") {
        return NextResponse.json(
          { error: "Customer portal login is only allowed for REGULAR customers." },
          { status: 400 }
        );
      }
      if (!email) {
        return NextResponse.json(
          { error: "Email is required to create a login." },
          { status: 400 }
        );
      }
      if (!data.loginPassword || data.loginPassword.length < 8) {
        return NextResponse.json(
          { error: "Login password must be at least 8 characters." },
          { status: 400 }
        );
      }
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.customer.findUniqueOrThrow({
          where: { id: data.id },
        });

        let linkedUserId = existing.userId;
        if (data.createLogin && !linkedUserId && email && data.loginPassword) {
          const existingUser = await tx.user.findUnique({ where: { email } });
          if (existingUser) {
            if (existingUser.role !== "CUSTOMER") {
              throw new Error(
                "A staff/admin user already uses this email address."
              );
            }
            linkedUserId = existingUser.id;
          } else {
            const passwordHash = await bcrypt.hash(data.loginPassword, 12);
            const createdUser = await tx.user.create({
              data: {
                name: data.name,
                email,
                passwordHash,
                role: "CUSTOMER",
                phone: data.phone,
              },
            });
            linkedUserId = createdUser.id;
          }
        }

        const updated = await tx.customer.update({
          where: { id: data.id },
          data: {
            name: data.name,
            phone: data.phone,
            email,
            address: data.address || null,
            gstin: data.gstin || null,
            category: data.category,
            dealerDiscountPercent:
              data.category === "DEALER"
                ? Number(data.dealerDiscountPercent ?? 0)
                : 0,
            creditLimit:
              data.category === "DEALER" &&
              data.creditLimit !== undefined &&
              data.creditLimit !== null
                ? Number(data.creditLimit)
                : null,
            userId: linkedUserId,
          },
          include: {
            rewardAccount: true,
            user: { select: { id: true, email: true } },
          },
        });

        if (updated.category === "REGULAR") {
          await tx.rewardAccount.upsert({
            where: { customerId: updated.id },
            update: {},
            create: {
              customerId: updated.id,
              pointsBalance: 0,
              lifetimePoints: 0,
            },
          });
        }

        return { existing, updated };
      });

      if (result.existing.category !== result.updated.category) {
        await logAudit({
          userId: session.user.id,
          userName: session.user.name,
          action: "CUSTOMER_CATEGORY_CHANGE",
          entity: "Customer",
          entityId: result.updated.id,
          details: `Changed ${result.updated.name} category from ${result.existing.category} to ${result.updated.category}`,
        });
      } else {
        await logAudit({
          userId: session.user.id,
          userName: session.user.name,
          action: "CUSTOMER_UPDATE",
          entity: "Customer",
          entityId: result.updated.id,
          details: `Updated customer ${result.updated.name} (${result.updated.category})`,
        });
      }

      return NextResponse.json({
        customer: serializeDecimals(result.updated),
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Failed to update customer",
        },
        { status: 400 }
      );
    }
  }

  // Record Udhaar payment
  const amount = Math.max(0, Number(body.amount) || 0);
  if (amount <= 0) {
    return NextResponse.json(
      { error: "Invalid payment amount" },
      { status: 400 }
    );
  }

  const customer = await prisma.$transaction(async (tx) => {
    await tx.customerPayment.create({
      data: {
        customerId: body.customerId,
        amount,
        paymentMode: body.paymentMode || "CASH",
        notes: body.notes || null,
      },
    });
    const cur = await tx.customer.findUniqueOrThrow({
      where: { id: body.customerId },
    });
    const nextBal = Math.max(0, toNum(cur.udhaarBalance) - amount);
    return tx.customer.update({
      where: { id: body.customerId },
      data: { udhaarBalance: nextBal },
    });
  });

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "CUSTOMER_PAYMENT",
    entity: "Customer",
    entityId: customer.id,
    details: `Recorded ₹${amount} Udhaar payment for ${customer.name}`,
  });

  return NextResponse.json({ customer: serializeDecimals(customer) });
}
