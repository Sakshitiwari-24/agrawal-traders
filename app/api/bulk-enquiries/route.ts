import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const bulkEnquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  firm_name: z.string().trim().max(150).optional().or(z.literal("")),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/, "Enter a valid phone number"),
  project_type: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(200),
  required_items: z.string().trim().min(5).max(3000),
  expected_date: z.string().optional().or(z.literal("")),
  boq_file_name: z.string().optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rate = checkRateLimit(`bulk:${ip}`, 5, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rate.retryAfterSeconds}s before submitting again.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const parsed = bulkEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      success: true,
      id: `bulk-demo-${Date.now()}`,
      message: "Bulk BOQ enquiry received (demo mode).",
    });
  }

  try {
    const supabase = await createClient();
    const { data: row, error } = await supabase
      .from("bulk_enquiries")
      .insert({
        name: data.name,
        firm_name: data.firm_name || null,
        phone: data.phone,
        project_type: data.project_type,
        location: data.location,
        required_items: data.required_items,
        expected_date: data.expected_date || null,
        boq_file_url: data.boq_file_name || null,
        status: "New",
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, id: row.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save bulk enquiry" }, { status: 500 });
  }
}
