import { getPlan } from "@pilotforms/shared";
import { createSupabaseServiceClient, requireAdminUser } from "@/lib/supabase/server";
import { readAll } from "@/features/records/repository";

const COLORS = ["#3b82f6", "#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ef4444"];
const SUBMITTED = ["completed", "synced"];

export function dashboardMonths(now = new Date()) {
  // Reporting uses Asia/Manila; midnight there is 16:00 UTC on the previous day.
  const local = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return Array.from({ length: 6 }, (_, index) => {
    const year = local.getUTCFullYear();
    const month = local.getUTCMonth() - 5 + index;
    const label = new Date(Date.UTC(year, month, 1));
    return {
      month: label.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }),
      start: new Date(Date.UTC(year, month, 1, -8)).toISOString(),
      end: new Date(Date.UTC(year, month + 1, 1, -8)).toISOString(),
    };
  });
}

interface Instance { id: string; template_id: string; status: string; created_at: string }
interface Flight { id: string; flight_number: string; departure_code: string; arrival_code: string; status: string }

export interface DashboardData {
  pilots: number; activeSubs: number; formsSubmitted: number; flightsCount: number;
  templateSubmissions: { name: string; submissions: number; color: string }[];
  planData: { name: string; value: number; color: string }[];
  recentInstances: Instance[]; recentFlights: Flight[];
  monthlyGrowth: { month: string; forms: number; users: number }[];
}

export async function getDashboardData(): Promise<DashboardData> {
  await requireAdminUser();
  const client = createSupabaseServiceClient();
  const count = async (query: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    const { count, error } = await query;
    if (error) throw new Error(error.message);
    return count ?? 0;
  };
  const monthly = dashboardMonths().map(async ({ month, start, end }) => {
    const [forms, users] = await Promise.all([
      count(client.from("form_instances").select("id", { count: "exact", head: true }).in("status", SUBMITTED).gte("created_at", start).lt("created_at", end)),
      count(client.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", start).lt("created_at", end)),
    ]);
    return { month, forms, users };
  });
  const [pilots, activeSubs, formsSubmitted, flightsCount, templates, instances, subscriptions, recentInstances, recentFlights, monthlyGrowth] = await Promise.all([
    count(client.from("profiles").select("id", { count: "exact", head: true }).eq("role", "pilot")),
    count(client.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active")),
    count(client.from("form_instances").select("id", { count: "exact", head: true }).in("status", SUBMITTED)),
    count(client.from("flights").select("id", { count: "exact", head: true })),
    readAll<{ id: string; name: string }>(client, "form_templates", "id,name"),
    readAll<Pick<Instance, "template_id" | "status">>(client, "form_instances", "id,template_id,status"),
    readAll<{ plan: string }>(client, "subscriptions", "id,plan"),
    client.from("form_instances").select("id,template_id,status,created_at").in("status", SUBMITTED).order("created_at", { ascending: false }).order("id").limit(5),
    client.from("flights").select("id,flight_number,departure_code,arrival_code,status").order("created_at", { ascending: false }).order("id").limit(4),
    Promise.all(monthly),
  ]);
  if (recentInstances.error) throw new Error(recentInstances.error.message);
  if (recentFlights.error) throw new Error(recentFlights.error.message);

  const names = new Map(templates.map((row) => [row.id, row.name]));
  const templateCounts = new Map<string, number>();
  for (const row of instances) {
    if (!SUBMITTED.includes(row.status)) continue;
    templateCounts.set(row.template_id, (templateCounts.get(row.template_id) ?? 0) + 1);
  }
  const planCounts = new Map<string, number>();
  for (const row of subscriptions) {
    const name = getPlan(row.plan)?.name ?? row.plan ?? "Unknown";
    planCounts.set(name, (planCounts.get(name) ?? 0) + 1);
  }
  return {
    pilots, activeSubs, formsSubmitted, flightsCount,
    templateSubmissions: [...templateCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6)
      .map(([id, submissions], index) => ({ name: names.get(id) ?? id.slice(0, 8), submissions, color: COLORS[index]! })),
    planData: [...planCounts].sort(([a], [b]) => a.localeCompare(b)).map(([name, value], index) => ({ name, value, color: COLORS[index % COLORS.length]! })),
    recentInstances: recentInstances.data ?? [], recentFlights: recentFlights.data ?? [], monthlyGrowth,
  };
}
