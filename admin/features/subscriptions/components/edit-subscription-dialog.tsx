"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getPlan, PLAN_LIST } from "@pilotforms/shared";
import type { SubscriptionRow } from "../repository";
import { updateSubscription } from "../actions";

interface Props {
  subscription: SubscriptionRow;
  onClose: () => void;
  onSave: (updated: SubscriptionRow) => void;
}

const STATUS_LABELS: Record<string, string> = {
  trialing: "Trialing",
  active: "Active",
  pending: "Pending payment",
  expired: "Expired",
  cancelled: "Cancelled",
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 16);
}

export function EditSubscriptionDialog({ subscription, onClose, onSave }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState(subscription.status);
  const [plan, setPlan] = useState(subscription.plan);
  const [periodEnd, setPeriodEnd] = useState(toLocalInput(subscription.subscription_ends_at));

  const planOptions = useMemo(
    () =>
      PLAN_LIST.map((p) => ({
        value: p.id,
        label: getPlan(p.id)?.name ?? p.name,
      })),
    [],
  );

  /** Changes that remove/shorten access need a second confirmation click. */
  const isDestructive = useMemo(() => {
    const nextEndIso = periodEnd ? new Date(periodEnd).toISOString() : null;
    const statusChanged = status !== subscription.status;
    const planChanged = plan !== subscription.plan;
    const currentEnd = subscription.subscription_ends_at;
    const endShortened =
      currentEnd !== nextEndIso &&
      (nextEndIso === null ||
        (currentEnd !== null && new Date(nextEndIso) < new Date(currentEnd)));
    return statusChanged || planChanged || endShortened;
  }, [status, plan, periodEnd, subscription]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (isDestructive && !confirming) {
      setConfirming(true);
      return;
    }

    setSaving(true);
    const formData = new FormData(e.currentTarget);
    formData.set("id", subscription.id);
    formData.set("status", status);
    formData.set("plan", plan);
    formData.set("subscription_ends_at", periodEnd);
    const result = await updateSubscription({ error: null, success: false }, formData);

    if (result.error) {
      setError(result.error);
      setSaving(false);
      setConfirming(false);
    } else {
      const nextEndIso = periodEnd ? new Date(periodEnd).toISOString() : null;
      onSave({
        ...subscription,
        status,
        plan,
        subscription_ends_at: nextEndIso,
        current_period_end: nextEndIso,
      });
      router.refresh();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-semibold text-runway-900">Edit Subscription</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-runway-700">User</label>
            <p className="mt-1 text-sm text-runway-900">
              {subscription.user_name || subscription.user_id}
            </p>
          </div>

          <div>
            <label htmlFor="status" className="block text-sm font-medium text-runway-700">
              Status
            </label>
            <select
              id="status"
              name="status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as SubscriptionRow["status"]);
                setConfirming(false);
              }}
              className="mt-1 block w-full rounded-lg border border-runway-300 px-3 py-2 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
            >
              {(["trialing", "active", "pending", "expired", "cancelled"] as const).map((value) => (
                <option key={value} value={value}>
                  {STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="plan" className="block text-sm font-medium text-runway-700">
              Plan
            </label>
            <select
              id="plan"
              name="plan"
              value={plan}
              onChange={(e) => {
                setPlan(e.target.value as SubscriptionRow["plan"]);
                setConfirming(false);
              }}
              className="mt-1 block w-full rounded-lg border border-runway-300 px-3 py-2 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
            >
              {planOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="subscription_ends_at" className="block text-sm font-medium text-runway-700">
              Subscription Ends
            </label>
            <input
              id="subscription_ends_at"
              name="subscription_ends_at"
              type="datetime-local"
              value={periodEnd}
              onChange={(e) => {
                setPeriodEnd(e.target.value);
                setConfirming(false);
              }}
              className="mt-1 block w-full rounded-lg border border-runway-300 px-3 py-2 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
            <p className="mt-1 text-xs text-runway-400">
              Leave empty for no expiry (lifetime access).
            </p>
          </div>

          {confirming && isDestructive && (
            <div
              className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200"
              role="alert"
            >
              This change affects the user&apos;s access (status, plan, or a shortened/removed
              period). Click <span className="font-semibold">Save</span> again to confirm.
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-runway-700 transition-colors hover:bg-runway-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                confirming ? "bg-amber-600 hover:bg-amber-700" : "bg-brand-600 hover:bg-brand-700"
              }`}
            >
              {saving ? "Saving…" : confirming ? "Confirm change" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
