import { createSupabaseServiceClient, requireAdminUser } from "./server";

export const tables = [
  "aircraft", "flights", "form_instances", "payments",
  "chat_channels", "community_messages", "organizations",
  "pilot_logbook", "pilot_profiles", "notifications", "user_preferences",
] as const;

export type TableName = (typeof tables)[number];

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;

export async function getList(table: TableName, select = "*", order?: string) {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();
  let q = supabase.from(table).select(select);
  if (order) q = q.order(order, { ascending: false });
  const { data, error } = await q.limit(MAX_PAGE_SIZE);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getListPaginated(
  table: TableName,
  opts: {
    select?: string;
    order?: string;
    direction?: "asc" | "desc";
    page?: number;
    pageSize?: number;
    search?: string;
    searchColumns?: string[];
    /** Also match the owner's name. The table needs a foreign key to profiles. */
    searchProfileName?: boolean;
  } = {},
): Promise<PaginatedResult<Record<string, unknown>>> {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();
  const { select = "*", order, direction = "desc", page = 1, pageSize = DEFAULT_PAGE_SIZE } = opts;
  const safePageSize = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
  const offset = (Math.max(1, page) - 1) * safePageSize;
  const search = opts.search?.trim().slice(0, 100).replace(/[(),*%]/g, " ") ?? "";
  const searchFilters = search ? (opts.searchColumns ?? []).map((column) => `${column}.ilike.*${search}*`) : [];
  const matchProfile = Boolean(search && opts.searchProfileName);
  if (matchProfile) searchFilters.push("profile_match.not.is.null");
  const searchExpression = searchFilters.join(",");
  const matchSelect = matchProfile ? ",profile_match:profiles()" : "";

  let countQuery = supabase
    .from(table)
    .select(`*${matchSelect}`, { count: "exact", head: true });
  let q = supabase.from(table).select(`${select}${matchSelect}`);
  if (matchProfile) {
    countQuery = countQuery.ilike("profile_match.full_name", `%${search}%`);
    q = q.ilike("profile_match.full_name", `%${search}%`);
  }
  if (searchExpression) {
    countQuery = countQuery.or(searchExpression);
    q = q.or(searchExpression);
  }
  // The id keeps equal values in the same order on every page.
  if (order) q = q.order(order, { ascending: direction === "asc" }).order("id", { ascending: true });
  q = q.range(offset, offset + safePageSize - 1);

  const [{ count, error: countError }, { data, error }] = await Promise.all([countQuery, q]);
  if (countError) throw new Error(countError.message);
  if (error) throw new Error(error.message);

  const total = count ?? 0;
  return {
    data: (data as unknown as Record<string, unknown>[]) ?? [],
    total,
    page,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}

export async function getById(table: TableName, id: string, select = "*") {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.from(table).select(select).eq("id", id).single();
  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(error.message);
  return data;
}

export async function removeRow(table: TableName, id: string) {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updateRow(table: TableName, id: string, data: Record<string, unknown>) {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();
  const { error } = await supabase.from(table).update(data).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Fetch all rows across pages (for broadcast/aggregate use cases). */
export async function fetchAllRows<T>(
  table: TableName,
  select = "*",
  order?: string,
): Promise<T[]> {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();
  const PAGE = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select(select);
    if (order) q = q.order(order, { ascending: false });
    q = q.range(from, from + PAGE - 1);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const page = (data as T[]) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}
