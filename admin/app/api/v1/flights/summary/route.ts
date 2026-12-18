import { NextResponse } from "next/server";
import { recordSummary } from "@/features/records/repository";

export async function GET() {
  try {
    return NextResponse.json({ data: await recordSummary("flights") });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load flight summary";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
