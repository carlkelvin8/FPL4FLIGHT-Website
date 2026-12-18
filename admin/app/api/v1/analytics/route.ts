import { NextResponse } from "next/server";
import { getAnalyticsOverview, getDailyActivity } from "@/features/analytics";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const days = Math.min(90, Math.max(1, parseInt(searchParams.get("days") ?? "30", 10) || 30));

    const [overview, daily] = await Promise.all([
      getAnalyticsOverview(),
      getDailyActivity(days),
    ]);

    return NextResponse.json({ overview, daily }, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
