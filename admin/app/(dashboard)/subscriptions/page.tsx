import type { SubscriptionRow } from "@/features/subscriptions";
import { SubscriptionRepository } from "@/features/subscriptions";
import { SubscriptionList } from "@/features/subscriptions/components/subscription-list";

export const dynamic = "force-dynamic";

export default async function SubscriptionsPage() {
  const result = await new SubscriptionRepository()
    .list(1, 100)
    .catch(() => ({ data: [] as SubscriptionRow[], total: 0 }));
  const subs = result.data;

  const activeCount = subs.filter((s) => s.status === "active").length;
  const trialingCount = subs.filter((s) => s.status === "trialing").length;
  const lifetimeCount = subs.filter((s) => s.plan === "lifetime").length;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-runway-900">Subscriptions</h1>
        <p className="mt-1 text-sm text-runway-500">
          Plans, trials and billing state — driven by PayMongo webhooks.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Total Subscriptions</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{result.total}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Active</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Trialing</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{trialingCount}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Lifetime Plans</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{lifetimeCount}</p>
        </div>
      </div>

      <SubscriptionList subscriptions={subs} />
    </section>
  );
}
