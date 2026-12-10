import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action")?.trim() || "";
  const where = action && action !== "ALL" ? { action } : {};

  const logs = await prisma.auditLog.findMany({
    where,
    take: 200,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ logs });
}
