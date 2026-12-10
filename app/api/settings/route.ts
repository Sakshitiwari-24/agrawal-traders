import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  const isStaff =
    session?.user?.role === "ADMIN" || session?.user?.role === "CASHIER";

  const settings = await prisma.shopSetting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  if (!isStaff) {
    return NextResponse.json({
      settings: {
        shopName: settings.shopName,
        logoUrl: settings.logoUrl,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        gstin: settings.gstin,
        upiId: settings.upiId,
        invoiceFooter: settings.invoiceFooter,
      },
    });
  }

  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const body = await request.json();
  const settings = await prisma.shopSetting.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      shopName: body.shopName ?? "Agrawal Traders",
      logoUrl: body.logoUrl || null,
      address: body.address ?? "",
      phone: body.phone ?? "",
      email: body.email ?? "",
      gstin: body.gstin ?? "",
      bankDetails: body.bankDetails ?? "",
      upiId: body.upiId ?? "",
      invoicePrefix: body.invoicePrefix ?? "AT",
      invoiceFooter: body.invoiceFooter ?? "",
      quotationPrefix: body.quotationPrefix ?? "QT",
      defaultValidityDays: Number(body.defaultValidityDays) || 15,
      defaultTerms: body.defaultTerms ?? "",
    },
    update: {
      shopName: body.shopName,
      logoUrl: body.logoUrl !== undefined ? body.logoUrl || null : undefined,
      address: body.address,
      phone: body.phone,
      email: body.email ?? "",
      gstin: body.gstin,
      bankDetails: body.bankDetails ?? "",
      upiId: body.upiId,
      invoicePrefix: body.invoicePrefix,
      invoiceFooter: body.invoiceFooter,
      quotationPrefix: body.quotationPrefix || "QT",
      defaultValidityDays: Math.max(1, Number(body.defaultValidityDays) || 15),
      defaultTerms: body.defaultTerms ?? "",
    },
  });
  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "SETTINGS_UPDATE",
    entity: "ShopSetting",
    entityId: "default",
    details: `Updated shop profile (${settings.shopName})`,
  });
  return NextResponse.json({ settings });
}
