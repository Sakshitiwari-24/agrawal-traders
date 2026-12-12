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
  checkReceiptDuplicate,
  deleteReceiptFileSafe,
  getOrCreateRewardSettings,
  recordRewardTransaction,
  resolveCustomerForUser,
  validateAndSaveReceiptFile,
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
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  // Customer edit / re-upload flow (PENDING or REJECTED only)
  if (session.user.role === "CUSTOMER") {
    const customer = await resolveCustomerForUser(session.user);
    if (!customer || customer.category !== "REGULAR") {
      return NextResponse.json(
        { error: "Only REGULAR customers can manage receipts." },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let billNumber = "";
    let purchaseDateRaw = "";
    let claimedAmount = NaN;
    let customerNote = "";
    let newFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData().catch(() => null);
      if (!fd) {
        return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
      }
      const f = fd.get("file");
      if (f instanceof File && f.size > 0) newFile = f;
      billNumber = String(fd.get("billNumber") || "").trim();
      purchaseDateRaw = String(fd.get("purchaseDate") || "").trim();
      claimedAmount = Number(fd.get("claimedAmount"));
      customerNote = String(fd.get("customerNote") || "").trim().slice(0, 300);
    } else {
      const json = (await request.json().catch(() => null)) as {
        billNumber?: string;
        purchaseDate?: string;
        claimedAmount?: number;
        customerNote?: string;
      } | null;
      if (!json) {
        return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
      }
      billNumber = String(json.billNumber || "").trim();
      purchaseDateRaw = String(json.purchaseDate || "").trim();
      claimedAmount = Number(json.claimedAmount);
      customerNote = String(json.customerNote || "").trim().slice(0, 300);
    }

    if (billNumber.length < 2) {
      return NextResponse.json({ error: "Valid bill number is required" }, { status: 400 });
    }
    if (!purchaseDateRaw || Number.isNaN(Date.parse(purchaseDateRaw))) {
      return NextResponse.json({ error: "Valid purchase date is required" }, { status: 400 });
    }
    if (!Number.isFinite(claimedAmount) || claimedAmount <= 0) {
      return NextResponse.json(
        { error: "Claimed amount must be greater than zero" },
        { status: 400 }
      );
    }

    let savedNew: { filePath: string; fileMimeType: string; fileHash: string } | null = null;
    if (newFile) {
      try {
        savedNew = await validateAndSaveReceiptFile(newFile);
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Invalid file" },
          { status: 400 }
        );
      }
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.purchaseReceipt.findUnique({ where: { id } });
        if (!existing || existing.customerId !== customer.id) {
          throw new Error("NOT_FOUND:Receipt not found.");
        }
        if (existing.status === "APPROVED") {
          throw new Error("Approved receipts cannot be edited or re-uploaded.");
        }
        if (existing.status !== "PENDING" && existing.status !== "REJECTED") {
          throw new Error(`Receipts in ${existing.status} state cannot be edited.`);
        }

        const dupReason = await checkReceiptDuplicate(
          customer.id,
          billNumber,
          claimedAmount,
          savedNew ? savedNew.fileHash : existing.fileHash,
          existing.id
        );
        if (dupReason) {
          throw new Error(`CONFLICT:${dupReason}`);
        }

        const updated = await tx.purchaseReceipt.update({
          where: { id: existing.id },
          data: {
            billNumber,
            purchaseDate: new Date(purchaseDateRaw),
            claimedAmount: Math.round(claimedAmount * 100) / 100,
            customerNote: customerNote || null,
            status: "PENDING",
            rejectionReason: null,
            attemptCount: { increment: 1 },
            lastEditedAt: new Date(),
            ...(savedNew
              ? {
                  filePath: savedNew.filePath,
                  fileMimeType: savedNew.fileMimeType,
                  fileHash: savedNew.fileHash,
                }
              : {}),
          },
        });

        return { updated, oldFilePath: savedNew ? existing.filePath : null };
      });

      if (result.oldFilePath) {
        await deleteReceiptFileSafe(result.oldFilePath);
      }

      await logAudit({
        userId: session.user.id,
        userName: session.user.name || customer.name,
        action: "RECEIPT_CUSTOMER_EDIT",
        entity: "PurchaseReceipt",
        entityId: id,
        details: `${customer.name} updated receipt #${billNumber} (attempt #${result.updated.attemptCount})`,
      });

      return NextResponse.json({ receipt: serializeDecimals(result.updated) });
    } catch (err) {
      if (savedNew) {
        await deleteReceiptFileSafe(savedNew.filePath);
      }
      const msg = err instanceof Error ? err.message : "Failed to update receipt";
      if (msg.startsWith("NOT_FOUND:")) {
        return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
      }
      if (msg.startsWith("CONFLICT:")) {
        return NextResponse.json({ error: msg.slice("CONFLICT:".length) }, { status: 409 });
      }
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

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
        if (receipt.status !== "PENDING" && receipt.status !== "APPROVED") {
          throw new Error(`Receipt has already been ${receipt.status}`);
        }
        const wasApproved = receipt.status === "APPROVED";
        const prevPoints = receipt.pointsAwarded ?? 0;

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

        if (wasApproved && prevPoints > 0) {
          await recordRewardTransaction(tx, {
            customerId: receipt.customerId,
            type: "ADJUST",
            points: -prevPoints,
            reason: `Reversed points — receipt #${receipt.billNumber} rejected (${parsed.data.rejectionReason})`,
            relatedReceiptId: receipt.id,
            createdById: session.user.id,
            createdByName: session.user.name || "Admin",
          });
        }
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "CUSTOMER") {
    return NextResponse.json(
      { error: "Only the owning customer can withdraw a receipt." },
      { status: 403 }
    );
  }

  const customer = await resolveCustomerForUser(session.user);
  if (!customer || customer.category !== "REGULAR") {
    return NextResponse.json(
      { error: "Only REGULAR customers can manage receipts." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.purchaseReceipt.findUnique({ where: { id } });
      if (!existing || existing.customerId !== customer.id) {
        throw new Error("NOT_FOUND:Receipt not found.");
      }
      if (existing.status === "APPROVED") {
        throw new Error(
          "Approved receipts cannot be deleted because points have already been credited."
        );
      }
      if (existing.status !== "PENDING" && existing.status !== "REJECTED") {
        throw new Error(`Cannot delete receipt in ${existing.status} state.`);
      }

      const updated = await tx.purchaseReceipt.update({
        where: { id: existing.id },
        data: {
          status: "WITHDRAWN",
          lastEditedAt: new Date(),
        },
      });
      return { updated, filePath: existing.filePath };
    });

    await deleteReceiptFileSafe(result.filePath);

    await logAudit({
      userId: session.user.id,
      userName: session.user.name || customer.name,
      action: "RECEIPT_WITHDRAW",
      entity: "PurchaseReceipt",
      entityId: id,
      details: `${customer.name} withdrew receipt #${result.updated.billNumber}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete receipt";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
