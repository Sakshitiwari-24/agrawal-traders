import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import {
  calculateEarnedPoints,
  calculateExpiryDate,
} from "@/lib/rewards";
import {
  checkReceiptDuplicate,
  deleteReceiptFileSafe,
  getOrCreateRewardSettings,
  recordRewardTransaction,
  resolveCustomerForUser,
  validateAndSaveReceiptFile,
} from "@/lib/rewards-server";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status")?.toUpperCase() || "";
  const customerIdParam = searchParams.get("customerId")?.trim() || "";
  const q = searchParams.get("q")?.trim() || "";

  if (session.user.role === "ADMIN") {
    const where: Record<string, unknown> = {};
    if (status && status !== "ALL") {
      where.status = status;
    } else if (status === "ALL") {
      where.status = { not: "WITHDRAWN" };
    }
    if (customerIdParam) {
      where.customerId = customerIdParam;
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

    const [receipts, settings] = await Promise.all([
      prisma.purchaseReceipt.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              category: true,
              rewardAccount: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 200,
      }),
      getOrCreateRewardSettings(),
    ]);

    return NextResponse.json({
      receipts: serializeDecimals(receipts),
      settings,
    });
  }

  if (session.user.role === "CUSTOMER") {
    const customer = await resolveCustomerForUser(session.user);
    if (!customer || customer.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Receipts are available for REGULAR customers only." },
        { status: 403 }
      );
    }

    const receipts = await prisma.purchaseReceipt.findMany({
      where: { customerId: customer.id, status: { not: "WITHDRAWN" } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ receipts: serializeDecimals(receipts) });
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = session.user.role === "ADMIN";
  const isCustomer = session.user.role === "CUSTOMER";
  if (!isAdmin && !isCustomer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form" }, { status: 400 });
  }

  const file = formData.get("file");
  const billNumber = String(formData.get("billNumber") || "").trim();
  const purchaseDateRaw = String(formData.get("purchaseDate") || "").trim();
  const claimedAmount = Number(formData.get("claimedAmount"));
  const customerNote = String(formData.get("customerNote") || "").trim().slice(0, 300);
  const targetCustomerId = String(formData.get("customerId") || "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Receipt image or PDF file is required" },
      { status: 400 }
    );
  }
  if (billNumber.length < 2) {
    return NextResponse.json(
      { error: "Valid bill number is required" },
      { status: 400 }
    );
  }
  if (!purchaseDateRaw || Number.isNaN(Date.parse(purchaseDateRaw))) {
    return NextResponse.json(
      { error: "Valid purchase date is required" },
      { status: 400 }
    );
  }
  if (!Number.isFinite(claimedAmount) || claimedAmount <= 0) {
    return NextResponse.json(
      { error: "Claimed amount must be greater than zero" },
      { status: 400 }
    );
  }

  let customerId = "";
  let customerName = "";

  if (isAdmin) {
    if (!targetCustomerId) {
      return NextResponse.json(
        { error: "customerId is required when admin uploads a receipt" },
        { status: 400 }
      );
    }
    const cust = await prisma.customer.findUnique({
      where: { id: targetCustomerId },
    });
    if (!cust) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    if (cust.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Receipts can only be uploaded for REGULAR customers." },
        { status: 400 }
      );
    }
    customerId = cust.id;
    customerName = cust.name;
  } else {
    const cust = await resolveCustomerForUser(session.user);
    if (!cust || cust.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Only REGULAR customers can upload receipts for rewards." },
        { status: 403 }
      );
    }
    customerId = cust.id;
    customerName = cust.name;
  }

  let savedFile: { filePath: string; fileMimeType: string; fileHash: string };
  try {
    savedFile = await validateAndSaveReceiptFile(file);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid file" },
      { status: 400 }
    );
  }

  const duplicateReason = await checkReceiptDuplicate(
    customerId,
    billNumber,
    claimedAmount,
    savedFile.fileHash
  );
  if (duplicateReason) {
    await deleteReceiptFileSafe(savedFile.filePath);
    return NextResponse.json({ error: duplicateReason }, { status: 409 });
  }

  try {
    const roundedAmount = Math.round(claimedAmount * 100) / 100;
    const outcome = await prisma.$transaction(async (tx) => {
      const settings = await getOrCreateRewardSettings(tx);
      const autoPoints = settings.isEnabled
        ? calculateEarnedPoints(roundedAmount, settings)
        : 0;
      const autoApprove = settings.isEnabled;

      const rec = await tx.purchaseReceipt.create({
        data: {
          customerId,
          imageUrl: "",
          filePath: savedFile.filePath,
          fileMimeType: savedFile.fileMimeType,
          fileHash: savedFile.fileHash,
          billNumber,
          purchaseDate: new Date(purchaseDateRaw),
          claimedAmount: roundedAmount,
          customerNote: customerNote || null,
          attemptCount: 1,
          status: autoApprove ? "APPROVED" : "PENDING",
          approvedAmount: autoApprove ? roundedAmount : null,
          pointsAwarded: autoApprove ? autoPoints : null,
          reviewedById: autoApprove ? session.user.id : null,
          reviewedByName: autoApprove ? "Auto-Generated on Upload" : null,
          reviewedAt: autoApprove ? new Date() : null,
          uploadedByRole: isAdmin ? "ADMIN" : "CUSTOMER",
          uploadedById: session.user.id,
        },
      });
      const updated = await tx.purchaseReceipt.update({
        where: { id: rec.id },
        data: { imageUrl: `/api/rewards/receipts/${rec.id}/file` },
      });

      if (autoApprove && autoPoints > 0) {
        const expiresAt = calculateExpiryDate(new Date(), settings.expiryMonths);
        await recordRewardTransaction(tx, {
          customerId,
          type: "EARN",
          points: autoPoints,
          reason: `Receipt #${billNumber} uploaded (₹${roundedAmount})`,
          relatedReceiptId: updated.id,
          expiresAt,
          createdById: session.user.id,
          createdByName: session.user.name || customerName,
        });
      }

      return { receipt: updated, pointsAwarded: autoPoints };
    });

    await logAudit({
      userId: session.user.id,
      userName: session.user.name || customerName,
      action: "RECEIPT_UPLOAD",
      entity: "PurchaseReceipt",
      entityId: outcome.receipt.id,
      details: `${isAdmin ? "Admin" : "Customer"} uploaded receipt #${billNumber} (₹${roundedAmount}) for ${customerName}; auto-awarded ${outcome.pointsAwarded} pts`,
    });

    return NextResponse.json(
      {
        receipt: serializeDecimals(outcome.receipt),
        pointsAwarded: outcome.pointsAwarded,
      },
      { status: 201 }
    );
  } catch (err) {
    await deleteReceiptFileSafe(savedFile.filePath);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save receipt record",
      },
      { status: 500 }
    );
  }
}
