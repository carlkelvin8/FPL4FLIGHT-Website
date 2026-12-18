"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ErrorState } from "@/lib/components/error-state";
import type { DashboardData } from "@/features/analytics/dashboard";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  AreaChart,
  Area,
} from "recharts";

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-runway-200/60 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm">
      <p className="mb-1 text-xs font-medium text-runway-500">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="text-sm font-semibold" style={{ color: p.color || p.fill }}>
          {p.name || p.dataKey}: {typeof p.value === "number" ? p.value.toLocaleString() : p.value}
        </p>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/v1/dashboard", {
          cache: "no-store",
          signal: controller.signal,
        });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load dashboard");
        if (!controller.signal.aborted) setData(json.data);
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Unable to load dashboard");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);

  if (error)
    return (
      <section className="space-y-6">
        <h1 className="text-2xl font-semibold text-runway-900">Dashboard</h1>
        <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
      </section>
    );
  if (loading && !data)
    return (
      <section className="mx-auto max-w-[1600px] space-y-7 pb-8" aria-busy="true">
        <div className="rounded-2xl border border-runway-200 bg-white px-6 py-6 sm:px-8">
          <p className="mb-2 text-sm font-medium text-brand-700">Admin overview</p>
          <h1 className="text-3xl font-semibold tracking-tight text-runway-900">
            Flight operations
          </h1>
          <p className="mt-2 text-sm text-runway-500">
            Loading your pilots, aircraft, and activity…
          </p>
        </div>
        <div role="status" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <span className="sr-only">Loading dashboard metrics</span>
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-xl border border-runway-200 bg-white p-5"
            >
              <div className="h-3 w-28 rounded bg-runway-100" />
              <div className="mt-5 h-8 w-20 rounded bg-runway-100" />
              <div className="mt-3 h-3 w-36 rounded bg-runway-100" />
            </div>
          ))}
        </div>
      </section>
    );

  const d = data;

  const today = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <section className="mx-auto max-w-[1600px] space-y-7 pb-8">
      <svg width="0" height="0">
        <defs>
          <linearGradient id="barBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id="barPurple" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id="barCyan" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id="barGreen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id="barAmber" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id="barRed" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#ef4444" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id="areaForms" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="areaUsers" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.2} />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
          </linearGradient>
        </defs>
      </svg>

      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-runway-200 bg-white px-6 py-6 sm:px-8">
        <div>
          <p className="mb-2 text-sm font-medium text-brand-700">{today}</p>
          <h1 className="text-3xl font-semibold tracking-tight text-runway-900">
            Flight operations
          </h1>
          <p className="mt-2 text-sm text-runway-500">
            A live overview of your pilots, aircraft, and activity.
          </p>
        </div>
        <button
          onClick={() => setRevision((value) => value + 1)}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-runway-200 bg-white px-4 py-2.5 text-sm font-medium text-runway-700 shadow-sm transition-colors hover:bg-runway-50 disabled:opacity-50"
        >
          <span className={`h-2 w-2 rounded-full ${d ? "bg-green-500" : "bg-gray-400"}`} />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { href: "/users", label: "Manage pilots", note: "View user profiles", icon: "♙" },
          { href: "/submissions", label: "Review forms", note: "Check submissions", icon: "▤" },
          { href: "/flights", label: "Flight activity", note: "Browse flight records", icon: "⌁" },
          { href: "/analytics", label: "View analytics", note: "Explore reports", icon: "↗" },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group flex items-center gap-3 rounded-xl border border-runway-200 bg-white p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            <span
              aria-hidden="true"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-runway-100 text-lg text-brand-700 transition-colors group-hover:bg-white"
            >
              {action.icon}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-runway-800">
                {action.label}
              </span>
              <span className="mt-0.5 block truncate text-xs text-runway-500">{action.note}</span>
            </span>
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-runway-200 bg-white p-5 shadow-sm shadow-runway-900/[0.025]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-runway-500">Total pilots</p>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-lg text-blue-700">
              ♙
            </span>
          </div>
          <p className="mt-4 text-3xl font-semibold tracking-tight text-runway-900">
            {d?.pilots.toLocaleString() ?? "—"}
          </p>
          <p className="mt-1 text-xs text-runway-500">Registered pilot accounts</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5 shadow-sm shadow-runway-900/[0.025]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-runway-500">Active subscriptions</p>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-lg text-emerald-700">
              ✓
            </span>
          </div>
          <p className="mt-4 text-3xl font-semibold tracking-tight text-runway-900">
            {d?.activeSubs.toLocaleString() ?? "—"}
          </p>
          <p className="mt-1 text-xs text-runway-500">Currently active plans</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5 shadow-sm shadow-runway-900/[0.025]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-runway-500">Forms submitted</p>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-lg text-indigo-700">
              ▤
            </span>
          </div>
          <p className="mt-4 text-3xl font-semibold tracking-tight text-runway-900">
            {d?.formsSubmitted.toLocaleString() ?? "—"}
          </p>
          <p className="mt-1 text-xs text-runway-500">Completed flight paperwork</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5 shadow-sm shadow-runway-900/[0.025]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-runway-500">Flights recorded</p>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-50 text-lg text-violet-700">
              ⌁
            </span>
          </div>
          <p className="mt-4 text-3xl font-semibold tracking-tight text-runway-900">
            {d?.flightsCount.toLocaleString() ?? "—"}
          </p>
          <p className="mt-1 text-xs text-runway-500">Flight activity in the system</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-7">
        <div className="overflow-hidden rounded-2xl border border-runway-200/80 bg-white p-6 lg:col-span-4">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-runway-900">
                Form Submissions by Template
              </h2>
              <p className="mt-0.5 text-xs text-runway-400">
                Completed and synced forms across all records
              </p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={d?.templateSubmissions ?? []}
              margin={{ top: 8, right: 8, left: -15, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                interval={0}
                angle={-15}
                textAnchor="end"
                height={60}
                axisLine={false}
                tickLine={false}
              />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f8fafc" }} />
              <Bar dataKey="submissions" radius={[6, 6, 0, 0]}>
                {(d?.templateSubmissions ?? []).map((_, i) => (
                  <Cell
                    key={i}
                    fill={`url(#bar${["Blue", "Purple", "Cyan", "Green", "Amber", "Red"][i]})`}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-hidden rounded-2xl border border-runway-200/80 bg-white p-6 lg:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-runway-900">Plan Distribution</h2>
              <p className="mt-0.5 text-xs text-runway-400">Real data from subscriptions</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={d?.planData ?? []}
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={105}
                paddingAngle={4}
                dataKey="value"
                stroke="none"
              >
                {(d?.planData ?? []).map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
            {(d?.planData ?? []).map((p) => (
              <div key={p.name} className="flex items-center gap-2 text-xs">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                <span className="font-medium text-runway-700">{p.name}</span>
                <span className="text-runway-400">{p.value}</span>
              </div>
            ))}
            {(d?.planData ?? []).length === 0 && (
              <span className="text-xs text-runway-400">No subscription data</span>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-runway-200/80 bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-runway-900">
            Monthly New Users & Submitted Forms
          </h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
              <span className="text-runway-500">Forms</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="h-2.5 w-2.5 rounded-full bg-purple-500" />
              <span className="text-runway-500">Users</span>
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart
            data={d?.monthlyGrowth ?? []}
            margin={{ top: 8, right: 8, left: -15, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 12, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="forms"
              stroke="#3b82f6"
              strokeWidth={2.5}
              fill="url(#areaForms)"
              dot={{ fill: "#3b82f6", stroke: "#fff", strokeWidth: 2, r: 4 }}
            />
            <Area
              type="monotone"
              dataKey="users"
              stroke="#8b5cf6"
              strokeWidth={2.5}
              fill="url(#areaUsers)"
              dot={{ fill: "#8b5cf6", stroke: "#fff", strokeWidth: 2, r: 4 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-runway-200/80 bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-runway-900">Recent Submissions</h2>
          {!d || d.recentInstances.length === 0 ? (
            <p className="py-8 text-center text-sm text-runway-400">No submissions yet.</p>
          ) : (
            <ul className="space-y-3">
              {d.recentInstances.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl bg-runway-50/50 p-3"
                >
                  <div>
                    <p className="text-sm text-runway-900">
                      <span className="font-mono text-xs text-runway-500">
                        {item.template_id?.slice(0, 8) ?? "Unknown"}
                      </span>
                      <span className="mx-1.5 text-runway-300">·</span>
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.status === "completed"
                            ? "bg-green-100 text-green-700"
                            : item.status === "synced"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {item.status}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-runway-400">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                </li>
              ))}
              <li>
                <Link
                  href="/submissions"
                  className="text-xs font-medium text-brand-600 hover:text-brand-800"
                >
                  View all →
                </Link>
              </li>
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-runway-200/80 bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-runway-900">Flights</h2>
          {!d || d.recentFlights.length === 0 ? (
            <p className="py-8 text-center text-sm text-runway-400">No flights yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {d.recentFlights.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-runway-50/50 p-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                        item.status === "departed"
                          ? "bg-green-100 text-green-700"
                          : item.status === "arrived"
                            ? "bg-green-100 text-green-700"
                            : item.status === "delayed"
                              ? "bg-red-100 text-red-700"
                              : "bg-indigo-100 text-indigo-700"
                      }`}
                    >
                      {item.flight_number?.split("-")[1] || "—"}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-runway-900">
                        {item.flight_number || "—"}
                      </p>
                      <p className="text-xs text-runway-400">
                        {item.departure_code || "?"} → {item.arrival_code || "?"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      item.status === "departed" || item.status === "arrived"
                        ? "bg-green-100 text-green-700"
                        : item.status === "delayed"
                          ? "bg-red-100 text-red-700"
                          : "bg-indigo-100 text-indigo-700"
                    }`}
                  >
                    {item.status}
                  </span>
                </li>
              ))}
              <li>
                <Link
                  href="/flights"
                  className="text-xs font-medium text-brand-600 hover:text-brand-800"
                >
                  View all →
                </Link>
              </li>
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
