import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/server";
import { AuditRepository } from "@/features/audit";

function getRepo(): AuditRepository {
  return new AuditRepository();
}

export async function GET(req: Request) {
  try {
    await requireAdminUser();
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "50", 10) || 50));
    const result = await getRepo().list(page, pageSize);
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    const status = message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

// DELETE removed — audit_logs is append-only (REQ-17.3). RLS has no DELETE policy.
