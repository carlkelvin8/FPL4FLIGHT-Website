import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuditLogRow {
  id: number;
  user_id: string | null;
  user_name: string | null;
  action: string;
  resource: string;
  resource_id: string | null;
  old_value: unknown;
  new_value: unknown;
  ip_address: string | null;
  created_at: string;
}

export interface AuditLogPage {
  data: AuditLogRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;

export class AuditRepository {
  private supabase = createSupabaseServerClient();

  async list(page = 1, pageSize = DEFAULT_PAGE_SIZE): Promise<AuditLogPage> {
    const safePageSize = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
    const offset = (Math.max(1, page) - 1) * safePageSize;

    const { count, error: countError } = await this.supabase
      .from("audit_logs")
      .select("*", { count: "exact", head: true });
    if (countError) throw new Error(countError.message);

    const { data, error } = await this.supabase
      .from("audit_logs")
      .select("*, profiles(full_name)")
      .order("created_at", { ascending: false })
      .range(offset, offset + safePageSize - 1);

    if (error) throw new Error(error.message);

    const total = count ?? 0;
    return {
      data: (data ?? []).map((row) => ({
        id: row.id,
        user_id: row.user_id,
        user_name: row.profiles?.full_name ?? null,
        action: row.action,
        resource: row.resource,
        resource_id: row.resource_id,
        old_value: row.old_value,
        new_value: row.new_value,
        ip_address: row.ip_address,
        created_at: row.created_at,
      })),
      total,
      page,
      pageSize: safePageSize,
      totalPages: Math.ceil(total / safePageSize),
    };
  }
}
