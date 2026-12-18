"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  SubscriptionRepository,
  type SubscriptionStatusValue,
  type UpdateSubscriptionInput,
} from "./repository";
import { requireAdminUser } from "@/lib/supabase/server";

function getRepo(): SubscriptionRepository {
  return new SubscriptionRepository();
}

const UpdateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["trialing", "active", "pending", "expired", "cancelled"]).optional(),
  plan: z.enum(["monthly", "six_months", "yearly", "lifetime"]).optional(),
  /** Empty string clears the expiry (lifetime-style rows). */
  subscription_ends_at: z.string().optional(),
});

export type ActionState = {
  error: string | null;
  success: boolean;
};

export async function updateSubscription(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const rawEnd = formData.get("subscription_ends_at");
  const parsed = UpdateSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status") || undefined,
    plan: formData.get("plan") || undefined,
    subscription_ends_at:
      typeof rawEnd === "string" && rawEnd.length > 0 ? rawEnd : undefined,
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "Invalid input", success: false };
  }

  try {
    await requireAdminUser();
    const input: UpdateSubscriptionInput = {};
    if (parsed.data.status) input.status = parsed.data.status;
    if (parsed.data.plan) input.plan = parsed.data.plan;
    // Distinguish "not sent" from "clear it": the dialog always sends the
    // field, and an empty value means the period must be cleared.
    if (typeof rawEnd === "string") {
      input.subscription_ends_at = rawEnd.length > 0 ? rawEnd : null;
    }
    await getRepo().update(parsed.data.id, input);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to update subscription.",
      success: false,
    };
  }

  revalidatePath("/subscriptions");
  return { error: null, success: true };
}

export async function deleteSubscription(id: string): Promise<ActionState> {
  try {
    await requireAdminUser();
    await getRepo().delete(id);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to delete subscription.",
      success: false,
    };
  }

  revalidatePath("/subscriptions");
  return { error: null, success: true };
}

/** Admin-triggered expiry sweep for stale paid periods and abandoned checkouts. */
export async function runExpirySweep(): Promise<ActionState & { expired?: number; cancelled?: number }> {
  try {
    await requireAdminUser();
    const result = await getRepo().expireStale();
    revalidatePath("/subscriptions");
    return {
      error: null,
      success: true,
      expired: result.subscriptionsExpired,
      cancelled: result.paymentsCancelled,
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to run expiry sweep.",
      success: false,
    };
  }
}

export type { SubscriptionStatusValue };
