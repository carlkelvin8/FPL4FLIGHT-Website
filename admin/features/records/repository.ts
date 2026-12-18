import { z } from "zod";
import { createSupabaseServiceClient, requireAdminUser } from "@/lib/supabase/server";

export type RecordTable = "payments" | "flights";
const sortColumns = {
  payments: ["created_at", "user_id", "plan", "amount", "status", "paid_at"],
  flights: ["created_at", "date", "flight_number", "departure_code", "arrival_code", "aircraft", "status", "pilot_in_command"],
};

export function parseRecordQuery(table: RecordTable, params: URLSearchParams) {
  return z.object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
    search: z.string().trim().max(200).default(""),
    status: z.string().max(40).default(""),
    sort: z.string().refine((value) => sortColumns[table].includes(value), "Invalid sort column").default("created_at"),
    direction: z.enum(["asc", "desc"]).default("desc"),
  }).safeParse(Object.fromEntries(params));
}

type RecordQuery = Extract<ReturnType<typeof parseRecordQuery>, { success: true }>["data"];
type Client = ReturnType<typeof createSupabaseServiceClient>;

// Escape wildcard characters and quote values before building a PostgREST OR expression.
export function searchPattern(value: string) {
  return JSON.stringify(`%${value.replace(/[\\%_*]/g, "\\$&")}%`);
}

export async function readAll<T>(client: Client, table: string, select: string): Promise<T[]> {
  const rows: T[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client.from(table).select(select).order("id").range(offset, offset + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []) as unknown as T[]);
    if (!data || data.length < size) return rows;
  }
}

export async function listRecords(table: RecordTable, input: RecordQuery): Promise<{
  data: Record<string, unknown>[]; total: number; page: number; pageSize: number; totalPages: number;
}> {
  await requireAdminUser();
  const client = createSupabaseServiceClient();
  const billingColumns = new Set(["plan", "reference_number"]);
  if (table === "payments" && (input.search || input.sort === "plan")) {
    // Older billing schemas store the plan on subscriptions and have no reference_number.
    await Promise.all([...billingColumns].map(async (column) => {
      const { error } = await client.from("payments").select(column).limit(0);
      if (error?.code === "42703") billingColumns.delete(column);
      else if (error) throw new Error(error.message);
    }));
  }
  const select = table === "payments"
    ? `*,profiles(full_name),subscription_plan:subscriptions(plan)${input.search ? ",profile_match:profiles()" : ""}${input.search && !billingColumns.has("plan") ? ",subscription_match:subscriptions()" : ""}`
    : "*";
  let query = client.from(table).select(select, { count: "exact" });
  if (input.status) query = query.eq("status", input.status);
  if (input.search) {
    const columns = table === "payments"
      ? [...billingColumns, "status"]
      : ["flight_number", "departure_code", "arrival_code", "aircraft", "pilot_in_command", "status"];
    const filters = columns.map((column) => `${column}.ilike.${searchPattern(input.search)}`);
    if (table === "payments") {
      query = query.ilike("profile_match.full_name", `%${input.search.replace(/[\\%_*]/g, "\\$&")}%`);
      filters.push("profile_match.not.is.null");
      if (!billingColumns.has("plan")) {
        query = query.ilike("subscription_match.plan", `%${input.search.replace(/[\\%_*]/g, "\\$&")}%`);
        filters.push("subscription_match.not.is.null");
      }
      if (z.guid().safeParse(input.search).success) filters.push(`user_id.eq.${input.search}`);
      if (/^\d+(\.\d{1,2})?$/.test(input.search)) filters.push(`amount.eq.${Number(input.search)}`);
    }
    query = query.or(filters.join(","));
  }
  const offset = (input.page - 1) * input.pageSize;
  const sortColumn = table === "payments" && input.sort === "plan" && !billingColumns.has("plan")
    ? "subscription_plan(plan)"
    : table === "payments" && input.sort === "user_id" ? "profiles(full_name)" : input.sort;
  const { data, count, error } = await query.order(sortColumn, { ascending: input.direction === "asc", nullsFirst: false })
    .order("id", { ascending: true }).range(offset, offset + input.pageSize - 1);
  if (error?.code === "PGRST103") {
    // Concurrent deletions can leave the requested page past the last record.
    const first = await query.range(0, 0);
    if (first.error) throw new Error(first.error.message);
    const total = first.count ?? 0;
    return { data: [], total, page: input.page, pageSize: input.pageSize, totalPages: Math.ceil(total / input.pageSize) };
  }
  if (error) throw new Error(error.message);
  const total = count ?? 0;
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  return {
    data: table === "payments" ? rows.map((row) => ({ ...row, plan: row.plan ?? (row.subscription_plan as { plan?: string } | null)?.plan ?? null })) : rows,
    total, page: input.page, pageSize: input.pageSize, totalPages: Math.ceil(total / input.pageSize),
  };
}

export async function recordSummary(table: RecordTable) {
  await requireAdminUser();
  const client = createSupabaseServiceClient();
  const count = async (statuses?: string[]) => {
    let query = client.from(table).select("id", { count: "exact", head: true });
    if (statuses) query = query.in("status", statuses);
    const result = await query;
    if (result.error) throw new Error(result.error.message);
    return result.count ?? 0;
  };
  if (table === "flights") {
    const [total, active, completed, delayed] = await Promise.all([
      count(), count(["scheduled", "departed"]), count(["completed", "arrived"]), count(["delayed"]),
    ]);
    return { total, active, completed, delayed };
  }
  const [total, rows] = await Promise.all([
    count(), readAll<{ status: string; amount: number | string; currency: string }>(client, "payments", "id,status,amount,currency"),
  ]);
  const revenue: Record<string, number> = {};
  let paid = 0;
  for (const row of rows) {
    if (row.status !== "paid" && row.status !== "succeeded") continue;
    paid++;
    revenue[row.currency] = (revenue[row.currency] ?? 0) + Math.round(Number(row.amount) * 100);
  }
  return { total, paid, revenue: Object.fromEntries(Object.entries(revenue).map(([currency, cents]) => [currency, cents / 100])) };
}
