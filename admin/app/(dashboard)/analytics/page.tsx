"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Legend,
} from "recharts";

interface Stats {
  totalSubmissions: number;
  totalUsers: number;
  totalPilots: number;
  totalForms: number;
  activeTemplates: number;
  totalAircraft: number;
  totalFlights: number;
}

const COLORS = [
  "#2455d6",
  "#5178df",
  "#7694e8",
  "#96acee",
  "#b4c4f2",
  "#d2dcf7",
  "#365fb6",
  "#6887cf",
];
const ACTIVITY_COLORS = {
  forms: "#2455d6",
  flights: "#0ea5a4",
  messages: "#8b5cf6",
  users: "#f59e0b",
};

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-runway-200 bg-white px-3.5 py-2.5 shadow-lg">
      <p className="mb-1 text-xs text-runway-500">{label}</p>
      <p className="text-sm font-semibold text-brand-700">
        {payload[0].value.toLocaleString()} submissions
      </p>
    </div>
  );
}

const number = (value?: number) => (value ?? 0).toLocaleString();

export default function AnalyticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [submissionsByTemplate, setSubmissionsByTemplate] = useState<
    { name: string; count: number }[]
  >([]);
  const [dailyActivity, setDailyActivity] = useState<
    { date: string; flights: number; forms: number; messages: number; newUsers: number }[]
  >([]);
  const [userRoles, setUserRoles] = useState<{ name: string; value: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const urls = [
        "/api/v1/users",
        "/api/v1/forms",
        "/api/v1/form-instances",
        "/api/v1/aircraft",
        "/api/v1/flights",
        "/api/v1/analytics?days=30",
      ];
      const requestOptions: RequestInit = signal
        ? { cache: "no-store", signal }
        : { cache: "no-store" };
      const responses = await Promise.all(urls.map((url) => fetch(url, requestOptions)));
      const failed = responses.find((response) => !response.ok);
      if (failed) throw new Error(`Analytics request failed (HTTP ${failed.status}).`);
      const [users, forms, instances, aircraft, flights, activity] = await Promise.all(
        responses.map((response) => response.json()),
      );
      const rows = (result: any) =>
        Array.isArray(result.data) ? result.data : (result.data?.data ?? []);
      const userList = rows(users);
      const formList = rows(forms);
      const instanceList = rows(instances);
      const aircraftList = rows(aircraft);
      const flightList = rows(flights);
      setDailyActivity(activity.daily ?? []);
      setUserRoles(
        [
          { name: "Pilots", value: userList.filter((user: any) => user.role === "pilot").length },
          {
            name: "Admins",
            value: userList.filter(
              (user: any) => user.role === "admin" || user.role === "super_admin",
            ).length,
          },
          {
            name: "Other",
            value: userList.filter(
              (user: any) =>
                user.role !== "pilot" && user.role !== "admin" && user.role !== "super_admin",
            ).length,
          },
        ].filter((role) => role.value > 0),
      );
      setStats({
        totalSubmissions: instanceList.length,
        totalUsers: users.total ?? userList.length,
        totalPilots: userList.filter((user: any) => user.role === "pilot").length,
        totalForms: formList.length,
        activeTemplates: formList.filter((form: any) => form.isActive).length,
        totalAircraft: aircraftList.length,
        totalFlights: flightList.length,
      });
      const templateNames = new Map<string, string>(
        formList.map((form: any) => [form.id, form.name]),
      );
      const counts = new Map<string, number>();
      for (const instance of instanceList)
        counts.set(instance.template_id, (counts.get(instance.template_id) ?? 0) + 1);
      setSubmissionsByTemplate(
        [...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([id, count]) => ({ name: templateNames.get(id) || id.slice(0, 8), count })),
      );
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "Unable to load analytics.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchAll(controller.signal);
    return () => controller.abort();
  }, [fetchAll]);

  if (loading && !stats)
    return (
      <div
        className="flex min-h-64 items-center justify-center"
        role="status"
        aria-label="Loading analytics"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-runway-200 border-t-brand-600" />
      </div>
    );

  if (error && !stats)
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-white p-8">
        <p className="text-sm font-semibold text-runway-900">Analytics couldn’t load</p>
        <p className="mt-2 text-sm text-runway-500">{error}</p>
        <button
          onClick={() => void fetchAll()}
          className="mt-5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Try again
        </button>
      </section>
    );

  const metrics = [
    {
      label: "Form submissions",
      value: number(stats?.totalSubmissions),
      detail: "Completed forms",
      mark: "↗",
      tone: "bg-blue-50 text-blue-700",
    },
    {
      label: "Registered users",
      value: number(stats?.totalUsers),
      detail: `${number(stats?.totalPilots)} pilots`,
      mark: "◎",
      tone: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "Form templates",
      value: number(stats?.totalForms),
      detail: `${number(stats?.activeTemplates)} active`,
      mark: "▤",
      tone: "bg-sky-50 text-sky-700",
    },
    {
      label: "Aircraft",
      value: number(stats?.totalAircraft),
      detail: `${number(stats?.totalFlights)} recorded flights`,
      mark: "⌁",
      tone: "bg-violet-50 text-violet-700",
    },
  ];

  return (
    <section className="mx-auto max-w-[1500px] space-y-7 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-medium text-brand-700">Platform overview</p>
          <h1 className="text-3xl font-semibold tracking-tight text-runway-900">Analytics</h1>
          <p className="mt-2 text-sm text-runway-500">
            A live view of pilots, aircraft, and form activity.
          </p>
        </div>
        <button
          onClick={() => void fetchAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-runway-200 bg-white px-3.5 py-2 text-sm font-medium text-runway-700 shadow-sm transition-colors hover:bg-runway-50 disabled:opacity-50"
        >
          <span aria-hidden="true" className={loading ? "animate-spin" : ""}>
            ↻
          </span>{" "}
          Refresh data
        </button>
      </div>

      {error && (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          role="alert"
        >
          Showing the last loaded data. Refresh failed: {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <article
            key={metric.label}
            className="rounded-xl border border-runway-200 bg-white p-5 shadow-sm shadow-runway-900/[0.025]"
          >
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-runway-500">{metric.label}</p>
              <span
                className={`grid h-9 w-9 place-items-center rounded-lg text-lg ${metric.tone}`}
                aria-hidden="true"
              >
                {metric.mark}
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight text-runway-900">
              {metric.value}
            </p>
            <p className="mt-1 text-xs text-runway-500">{metric.detail}</p>
          </article>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-runway-200 bg-white shadow-sm shadow-runway-900/[0.025]">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-runway-100 px-5 py-5 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-runway-900">Submissions by form</h2>
            <p className="mt-1 text-sm text-runway-500">
              Most-used templates, ranked by submitted forms.
            </p>
          </div>
          <span className="text-xs text-runway-400">
            Top {submissionsByTemplate.length} templates
          </span>
        </div>
        {submissionsByTemplate.length ? (
          <div className="p-4 pt-6 sm:p-6">
            <ResponsiveContainer
              width="100%"
              height={Math.max(300, submissionsByTemplate.length * 48)}
            >
              <BarChart
                data={submissionsByTemplate}
                layout="vertical"
                margin={{ top: 0, right: 24, left: 10, bottom: 0 }}
              >
                <CartesianGrid stroke="#edf1f6" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tick={{ fontSize: 12, fill: "#475569" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f8fafc" }} />
                <Bar dataKey="count" name="Submissions" radius={[0, 5, 5, 0]} barSize={22}>
                  {submissionsByTemplate.map((item, index) => (
                    <Cell key={item.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="grid min-h-64 place-items-center px-6 text-center">
            <div>
              <p className="text-sm font-medium text-runway-700">No submissions yet</p>
              <p className="mt-1 text-sm text-runway-500">
                Template activity will appear here once forms are submitted.
              </p>
            </div>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <article className="overflow-hidden rounded-xl border border-runway-200 bg-white shadow-sm shadow-runway-900/[0.025]">
          <div className="border-b border-runway-100 px-5 py-5 sm:px-6">
            <h2 className="text-base font-semibold text-runway-900">Daily platform activity</h2>
            <p className="mt-1 text-sm text-runway-500">
              Forms, flights, chat messages, and new users over the last 30 days.
            </p>
          </div>
          <div className="p-4 pt-6 sm:p-6">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={dailyActivity} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#edf1f6" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(date) => date.slice(5)}
                  minTickGap={24}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip labelFormatter={(date) => String(date)} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="forms"
                  name="Forms"
                  stroke={ACTIVITY_COLORS.forms}
                  fill={ACTIVITY_COLORS.forms}
                  fillOpacity={0.09}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="flights"
                  name="Flights"
                  stroke={ACTIVITY_COLORS.flights}
                  fill={ACTIVITY_COLORS.flights}
                  fillOpacity={0.07}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="messages"
                  name="Messages"
                  stroke={ACTIVITY_COLORS.messages}
                  fill={ACTIVITY_COLORS.messages}
                  fillOpacity={0.05}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="newUsers"
                  name="New users"
                  stroke={ACTIVITY_COLORS.users}
                  fill={ACTIVITY_COLORS.users}
                  fillOpacity={0.04}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="rounded-xl border border-runway-200 bg-white shadow-sm shadow-runway-900/[0.025]">
          <div className="border-b border-runway-100 px-5 py-5 sm:px-6">
            <h2 className="text-base font-semibold text-runway-900">User roles</h2>
            <p className="mt-1 text-sm text-runway-500">Breakdown of registered accounts.</p>
          </div>
          {userRoles.length ? (
            <div className="p-5">
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={userRoles}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {userRoles.map((role, index) => (
                      <Cell key={role.name} fill={COLORS[index]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" />
                </PieChart>
              </ResponsiveContainer>
              <p className="text-center text-sm text-runway-500">
                {number(stats?.totalUsers)} registered users
              </p>
            </div>
          ) : (
            <div className="grid min-h-64 place-items-center text-sm text-runway-500">
              No user data available.
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
