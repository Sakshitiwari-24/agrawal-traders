import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { enquirySchema } from "@/lib/validators";

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rate = checkRateLimit(`enquiry:${ip}`, 5, 60_000);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        success: true,
        id: `demo-${Date.now()}`,
        message: "Enquiry received (demo mode — connect Supabase to persist).",
      },
      { status: 201 }
    );
  }

  try {
    const supabase = await createClient();
    const { data: enquiry, error: enquiryError } = await supabase
      .from("enquiries")
      .insert({
        customer_name: data.customer_name,
        phone: data.phone,
        email: data.email || null,
        customer_type: data.customer_type,
        message: data.message || null,
        source: data.source,
        status: "New",
      })
      .select("id")
      .single();

    if (enquiryError || !enquiry) {
      return NextResponse.json(
        { error: enquiryError?.message ?? "Failed to save enquiry" },
        { status: 500 }
      );
    }

    if (data.items && data.items.length > 0) {
      const itemsToInsert = data.items.map((item) => ({
        enquiry_id: enquiry.id,
        product_id: item.product_id ?? null,
        variant_id: item.variant_id ?? null,
        product_name: item.product_name,
        variant_label: item.variant_label ?? null,
        quantity: item.quantity,
      }));
      await supabase.from("enquiry_items").insert(itemsToInsert);
    }

    return NextResponse.json({ success: true, id: enquiry.id }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error saving enquiry" },
      { status: 500 }
    );
  }
}
