import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { runDailyPointExpiry } from "@/lib/rewards-server";

export async function POST(request: Request) {
  const cronHeader = request.headers.get("x-cron-secret") || "";
  const validCron =
    Boolean(process.env.CRON_SECRET) && cronHeader === process.env.CRON_SECRET;

  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "ADMIN";

  if (!isAdmin && !validCron) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const result = await runDailyPointExpiry(new Date(), {
    userId: session?.user?.id ?? null,
    userName: session?.user?.name ?? "Cron Expiry Trigger",
  });

  return NextResponse.json(result);
}
