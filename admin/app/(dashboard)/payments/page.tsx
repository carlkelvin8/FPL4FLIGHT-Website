"use client";

import { useEffect, useState } from "react";
import { getPlan } from "@pilotforms/shared";
import { useAdminRecords } from "@/lib/hooks/use-admin-records";
import { useSort } from "@/lib/hooks/use-sort";
import { Pagination } from "@/lib/components/pagination";
import { ErrorState } from "@/lib/components/error-state";

interface PaymentRow {
  id: string; user_id: string | null; plan: string | null; amount: number | string;
  currency: string; status: string; paid_at: string | null;
  profiles: { full_name: string | null } | null;
}

export default function PaymentsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sort, toggle } = useSort<PaymentRow>([], "created_at", "desc");
  const { rows: payments, summary, totalItems, totalPages, loading, hasLoaded, error, fetchData } =
    useAdminRecords<PaymentRow, { total: number; paid: number; revenue: Record<string, number> }>("payments", page, pageSize, search, statusFilter, sort, setPage);
  useEffect(() => { setPage(1); }, [search, statusFilter, sort.key, sort.dir, pageSize]);

  const paidCount = summary?.paid ?? 0;
  const totalRevenue = Object.entries(summary?.revenue ?? {}).map(([currency, amount]) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)
  ).join(" · ") || "—";

  const sortIcon = (key: string) => {
    if (sort.key !== key) return null;
    return <span className="ml-1 inline-block">{sort.dir === "asc" ? "▲" : "▼"}</span>;
  };

  if (loading && !hasLoaded) return (
    <div className="flex items-center justify-center py-20">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-runway-300 border-t-brand-500" />
    </div>
  );

  if (error) return (
    <section className="space-y-6" aria-busy={loading}>
      <div><h1 className="text-2xl font-semibold text-runway-900">Payments</h1><p className="mt-1 text-sm text-runway-500">Subscription payment transactions.</p></div>
      <ErrorState message={error} onRetry={fetchData} />
    </section>
  );

  return (
    <section className="space-y-6" aria-busy={loading}>
      <div><h1 className="text-2xl font-semibold text-runway-900">Payments</h1><p className="mt-1 text-sm text-runway-500">Subscription payment transactions.</p></div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Total Transactions</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{summary?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Paid</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{paidCount}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Paid Revenue</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">
            {totalRevenue}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-runway-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-runway-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <input type="text" placeholder="Search name, plan, reference, status, or exact amount..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-runway-300 bg-white px-3 py-2 text-sm text-runway-900 placeholder-runway-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:max-w-sm" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-runway-300 bg-white px-3 py-2 text-sm text-runway-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20">
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="succeeded">Succeeded</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        {loading && <p role="status" className="px-4 py-2 text-xs text-runway-500">Updating results…</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-runway-200">
            <thead className="bg-runway-50">
              <tr>
                <th className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-runway-600 hover:text-runway-900" onClick={() => toggle("user_id")}>User{sortIcon("user_id")}</th>
                <th className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-runway-600 hover:text-runway-900" onClick={() => toggle("plan")}>Plan{sortIcon("plan")}</th>
                <th className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-runway-600 hover:text-runway-900" onClick={() => toggle("amount")}>Amount{sortIcon("amount")}</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-runway-600">Currency</th>
                <th className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-runway-600 hover:text-runway-900" onClick={() => toggle("status")}>Status{sortIcon("status")}</th>
                <th className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-runway-600 hover:text-runway-900" onClick={() => toggle("paid_at")}>Paid At{sortIcon("paid_at")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-runway-100">
              {payments.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-16 text-center">
                  <svg className="mx-auto h-10 w-10 text-runway-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                  <p className="mt-3 text-sm font-medium text-runway-500">No payments{search ? " matching search" : " yet"}</p>
                </td></tr>
              )}
              {payments.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-runway-50">
                  <td className="px-4 py-3 text-sm font-medium text-runway-900">{p.profiles?.full_name || p.user_id || "Deleted user"}</td>
                  <td className="px-4 py-3 text-sm text-runway-700">{p.plan ? (getPlan(p.plan)?.name ?? p.plan) : "—"}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-runway-900">{new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency || "PHP" }).format(Number(p.amount))}</td>
                  <td className="px-4 py-3 text-sm text-runway-700">{p.currency}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${(p.status === "paid" || p.status === "succeeded") ? "bg-green-100 text-green-700" : p.status === "pending" ? "bg-amber-100 text-amber-700" : p.status === "refunded" ? "bg-blue-100 text-blue-700" : p.status === "cancelled" ? "bg-gray-100 text-gray-600" : "bg-red-100 text-red-700"}`}>{p.status}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-runway-500">{p.paid_at ? new Date(p.paid_at).toLocaleString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} alwaysVisible />
      </div>
    </section>
  );
}
