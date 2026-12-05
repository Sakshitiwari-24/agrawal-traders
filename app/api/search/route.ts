import { NextResponse } from "next/server";
import { getProducts } from "@/lib/data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  const products = await getProducts({ search: q, limit: 6 });
  const suggestions = products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category?.name ?? "",
    brand: p.brand?.name ?? "",
  }));

  return NextResponse.json({ suggestions });
}
