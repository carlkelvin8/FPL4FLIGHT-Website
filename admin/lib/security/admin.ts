import { NextResponse } from "next/server";
import { createSupabaseServerClient, createSupabaseServiceClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/ban-types
export type AdminRole = "pilot" | "admin" | "super_admin" | (string & {});

export function isAdmin(role: AdminRole | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export async function requireAdmin() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Unauthorized");
  const { data: profile } = (await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle()) as unknown as { data: { role: string | null } | null };
  if (!isAdmin(profile?.role)) {
    throw new Error("Forbidden");
  }
  return { user, supabase };
}

export async function auditAdminAction(
  actorId: string,
  action: string,
  resource: string,
  resourceId: string | null,
  details: Record<string, unknown> = {},
) {
  try {
    const service = createSupabaseServiceClient();
    const { error } = await service.from("audit_logs").insert({
      user_id: actorId,
      action,
      resource,
      resource_id: resourceId,
      new_value: details,
    });
    if (error) console.error(`[audit] logging failed: ${error.message}`, { action, resource, resourceId });
  } catch (e) {
    console.error("[audit] logging threw", e instanceof Error ? e.message : e);
  }
}

/**
 * Admin guard for Route Handlers. Returns a ready-to-send 401/403 Response
 * instead of throwing (throws surface as 500s in Next route handlers unless
 * each handler maps them manually).
 */
export async function requireAdminApi() {
  try {
    const { user } = await requireAdmin();
    return { ok: true as const, actor: user };
  } catch (e) {
    const message = e instanceof Error && e.message ? e.message : "Unauthorized";
    const status = message === "Forbidden" ? 403 : 401;
    return {
      ok: false as const,
      response: NextResponse.json({ error: message }, { status }),
    };
  }
}
