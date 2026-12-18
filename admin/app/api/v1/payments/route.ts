import { NextResponse } from "next/server";
import { getById } from "@/lib/supabase/admin-data";
import { listRecords, parseRecordQuery } from "@/features/records/repository";
import { requireAdminUser } from "@/lib/supabase/server";

export async function GET(req: Request) {
  try {
    await requireAdminUser();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (id) {
      const record = await getById("payments", id);
      return NextResponse.json(record ?? { error: "Not found" }, { status: record ? 200 : 404 });
    }
    const parsed = parseRecordQuery("payments", searchParams);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid query" }, { status: 400 });
    const result = await listRecords("payments", parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
