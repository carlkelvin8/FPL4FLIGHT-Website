import { NextResponse } from "next/server";
import { getDashboardData } from "@/features/analytics/dashboard";

export async function GET() {
  try {
    return NextResponse.json({ data: await getDashboardData() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load dashboard";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
