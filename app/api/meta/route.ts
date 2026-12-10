import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { serializeDecimals } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "ADMIN";

  const [categories, brands, suppliers] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    isAdmin
      ? prisma.supplier.findMany({ orderBy: { name: "asc" } })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    categories,
    brands,
    suppliers: serializeDecimals(suppliers),
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const type = body?.type;
  const rawName = typeof body?.name === "string" ? body.name.trim() : "";
  const slug = toSlug(rawName);
  const imageUrl =
    typeof body?.imageUrl === "string" && body.imageUrl.trim()
      ? body.imageUrl.trim()
      : null;

  if (!rawName || !slug || (type !== "category" && type !== "brand")) {
    return NextResponse.json(
      { error: "Valid type and non-empty name are required" },
      { status: 400 }
    );
  }

  try {
    if (type === "category") {
      const category = await prisma.category.create({
        data: { name: rawName, slug, imageUrl },
        include: { _count: { select: { products: true } } },
      });
      return NextResponse.json({ category }, { status: 201 });
    }

    const brand = await prisma.brand.create({
      data: { name: rawName, slug },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ brand }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Already exists or invalid name" },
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
  const type = body?.type;
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const rawName = typeof body?.name === "string" ? body.name.trim() : "";
  const slug = toSlug(rawName);

  if (!id || !rawName || !slug || (type !== "category" && type !== "brand")) {
    return NextResponse.json(
      { error: "Valid type, id, and non-empty name are required" },
      { status: 400 }
    );
  }

  try {
    if (type === "category") {
      const imageUrl =
        body.imageUrl !== undefined
          ? typeof body.imageUrl === "string" && body.imageUrl.trim()
            ? body.imageUrl.trim()
            : null
          : undefined;
      const category = await prisma.category.update({
        where: { id },
        data: {
          name: rawName,
          slug,
          ...(imageUrl !== undefined ? { imageUrl } : {}),
        },
        include: { _count: { select: { products: true } } },
      });
      return NextResponse.json({ category });
    }

    const brand = await prisma.brand.update({
      where: { id },
      data: { name: rawName, slug },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ brand });
  } catch {
    return NextResponse.json(
      { error: "Failed to update or duplicate name" },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const id = searchParams.get("id")?.trim() ?? "";

  if (!id || (type !== "category" && type !== "brand")) {
    return NextResponse.json(
      { error: "Valid type and id are required" },
      { status: 400 }
    );
  }

  try {
    if (type === "category") {
      await prisma.category.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }
    await prisma.brand.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Cannot delete while linked to existing products" },
      { status: 400 }
    );
  }
}
