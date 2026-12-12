import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  resolveCustomerForUser,
  resolveSafeReceiptAbsPath,
} from "@/lib/rewards-server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const receipt = await prisma.purchaseReceipt.findUnique({
    where: { id },
    select: {
      id: true,
      customerId: true,
      filePath: true,
      fileMimeType: true,
      billNumber: true,
    },
  });

  if (!receipt) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  const isAdmin = session.user.role === "ADMIN";
  if (!isAdmin) {
    if (session.user.role !== "CUSTOMER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const cust = await resolveCustomerForUser(session.user);
    if (!cust || cust.category !== "REGULAR" || cust.id !== receipt.customerId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const download = new URL(request.url).searchParams.get("download") === "1";

  try {
    const absPath = resolveSafeReceiptAbsPath(receipt.filePath);
    const bytes = await readFile(absPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": receipt.fileMimeType || "application/octet-stream",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="receipt-${receipt.billNumber.replace(/[^a-zA-Z0-9_-]/g, "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Receipt file missing from storage" },
      { status: 404 }
    );
  }
}
