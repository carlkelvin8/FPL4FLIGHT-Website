import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SubscriptionStatusValue = "trialing" | "active" | "pending" | "expired" | "cancelled";
export type PlanValue = "monthly" | "six_months" | "yearly" | "lifetime";

/** A user's in-flight checkout, if any (one pending payment per user). */
export interface PendingPaymentInfo {
  id: string;
  plan: string | null;
  amount: number | string;
  reference_number: string | null;
  created_at: string;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  user_email?: string | undefined;
  user_name?: string | undefined;
  status: SubscriptionStatusValue;
  plan: PlanValue;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  subscription_started_at: string | null;
  subscription_ends_at: string | null;
  /** Generated mirror of `subscription_ends_at` — read-only in the database. */
  current_period_end: string | null;
  amount: number | string | null;
  /** Set when the user has an unfinished checkout. */
  pending_payment?: PendingPaymentInfo | null;
  created_at: string;
  updated_at: string;
}

export type UpdateSubscriptionInput = {
  status?: SubscriptionStatusValue;
  plan?: PlanValue;
  /** ISO timestamp; `null` clears the expiry (lifetime-style rows). */
  subscription_ends_at?: string | null;
  trial_ends_at?: string | null;
  amount?: number | null;
};

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ExpirySweepResult {
  subscriptionsExpired: number;
  paymentsCancelled: number;
}

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;

interface RawSubscriptionRow {
  id: string;
  user_id: string;
  status: string;
  plan: string;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  subscription_started_at: string | null;
  subscription_ends_at: string | null;
  current_period_end: string | null;
  amount: number | string | null;
  created_at: string;
  updated_at: string;
  profiles?: { full_name?: string | null } | null;
}

function mapRow(
  row: RawSubscriptionRow,
  pendingByUser?: Map<string, PendingPaymentInfo>,
): SubscriptionRow {
  return {
    id: row.id,
    user_id: row.user_id,
    user_name: row.profiles?.full_name ?? undefined,
    status: row.status as SubscriptionStatusValue,
    plan: row.plan as PlanValue,
    trial_started_at: row.trial_started_at ?? null,
    trial_ends_at: row.trial_ends_at ?? null,
    subscription_started_at: row.subscription_started_at ?? null,
    subscription_ends_at: row.subscription_ends_at ?? null,
    current_period_end: row.current_period_end ?? null,
    amount: row.amount ?? null,
    pending_payment: pendingByUser?.get(row.user_id) ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export class SubscriptionRepository {
  private supabase = createSupabaseServerClient();

  /** Loads pending payments for the given users so the list can show them. */
  private async loadPendingPayments(
    userIds: string[],
  ): Promise<Map<string, PendingPaymentInfo>> {
    const map = new Map<string, PendingPaymentInfo>();
    if (userIds.length === 0) return map;
    const { data, error } = await this.supabase
      .from("payments")
      .select("id,user_id,plan,amount,reference_number,created_at")
      .eq("status", "pending")
      .in("user_id", userIds)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    for (const payment of data ?? []) {
      if (!map.has(payment.user_id)) map.set(payment.user_id, payment);
    }
    return map;
  }

  async list(page = 1, pageSize = DEFAULT_PAGE_SIZE): Promise<PaginatedResult<SubscriptionRow>> {
    const safePageSize = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
    const offset = (Math.max(1, page) - 1) * safePageSize;

    const { count, error: countError } = await this.supabase
      .from("subscriptions")
      .select("*", { count: "exact", head: true });
    if (countError) throw new Error(countError.message);

    const { data, error } = await this.supabase
      .from("subscriptions")
      .select("*, profiles(full_name)")
      .order("created_at", { ascending: false })
      .range(offset, offset + safePageSize - 1);
    if (error) throw new Error(error.message);

    const rows = data ?? [];
    const pending = await this.loadPendingPayments(rows.map((row) => row.user_id));
    const total = count ?? 0;
    return {
      data: rows.map((row) => mapRow(row, pending)),
      total,
      page,
      pageSize: safePageSize,
      totalPages: Math.ceil(total / safePageSize),
    };
  }

  async getById(id: string): Promise<SubscriptionRow | null> {
    const { data, error } = await this.supabase
      .from("subscriptions")
      .select("*, profiles(full_name)")
      .eq("id", id)
      .single();
    if (error) return null;

    const pending = await this.loadPendingPayments([data.user_id]);
    return mapRow(data, pending);
  }

  async update(id: string, input: UpdateSubscriptionInput): Promise<SubscriptionRow> {
    const payload: Record<string, unknown> = {};
    if (input.status !== undefined) payload.status = input.status;
    if (input.plan !== undefined) payload.plan = input.plan;
    if (input.subscription_ends_at !== undefined) {
      payload.subscription_ends_at = input.subscription_ends_at;
    }
    if (input.trial_ends_at !== undefined) payload.trial_ends_at = input.trial_ends_at;
    if (input.amount !== undefined) payload.amount = input.amount;

    const { data, error } = await this.supabase
      .from("subscriptions")
      .update(payload)
      .eq("id", id)
      .select("*, profiles(full_name)")
      .single();
    if (error) throw new Error(error.message);

    const pending = await this.loadPendingPayments([data.user_id]);
    return mapRow(data, pending);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.supabase.from("subscriptions").delete().eq("id", id);
    if (error) throw new Error(error.message);
  }

  /** Runs the server-side expiry sweep (expired periods + stale pendings). */
  async expireStale(): Promise<ExpirySweepResult> {
    const { data, error } = await this.supabase.rpc("expire_stale_subscriptions");
    if (error) throw new Error(error.message);
    const result = (data ?? {}) as {
      subscriptionsExpired?: number;
      paymentsCancelled?: number;
    };
    return {
      subscriptionsExpired: Number(result.subscriptionsExpired ?? 0),
      paymentsCancelled: Number(result.paymentsCancelled ?? 0),
    };
  }
}
