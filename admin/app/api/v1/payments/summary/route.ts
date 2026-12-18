import { NextResponse } from "next/server";
import { recordSummary } from "@/features/records/repository";

export async function GET() {
  try {
    return NextResponse.json({ data: await recordSummary("payments") });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load payment summary";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
