import { createSupabaseServiceClient, requireAdminUser } from "@/lib/supabase/server";

export interface AnalyticsOverview {
  totalUsers: number;
  totalAircraft: number;
  totalFlights: number;
  totalFormInstances: number;
  totalOrganizations: number;
  totalChatMessages: number;
  totalLogbookEntries: number;
  totalNotifications: number;
  usersThisMonth: number;
  flightsThisMonth: number;
  formsThisMonth: number;
}

export interface DailyActivity {
  date: string;
  flights: number;
  forms: number;
  messages: number;
  newUsers: number;
}

export async function getAnalyticsOverview(): Promise<AnalyticsOverview> {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const [
    usersRes,
    aircraftRes,
    flightsRes,
    formsRes,
    orgsRes,
    messagesRes,
    logbookRes,
    notifRes,
    usersMonthRes,
    flightsMonthRes,
    formsMonthRes,
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("aircraft").select("id", { count: "exact", head: true }),
    supabase.from("flights").select("id", { count: "exact", head: true }),
    supabase.from("form_instances").select("id", { count: "exact", head: true }),
    supabase.from("organizations").select("id", { count: "exact", head: true }),
    supabase.from("community_messages").select("id", { count: "exact", head: true }),
    supabase.from("pilot_logbook").select("id", { count: "exact", head: true }),
    supabase.from("notifications").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
    supabase.from("flights").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
    supabase.from("form_instances").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
  ]);

  const pick = (r: { count: number | null; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  };

  return {
    totalUsers: pick(usersRes),
    totalAircraft: pick(aircraftRes),
    totalFlights: pick(flightsRes),
    totalFormInstances: pick(formsRes),
    totalOrganizations: pick(orgsRes),
    totalChatMessages: pick(messagesRes),
    totalLogbookEntries: pick(logbookRes),
    totalNotifications: pick(notifRes),
    usersThisMonth: pick(usersMonthRes),
    flightsThisMonth: pick(flightsMonthRes),
    formsThisMonth: pick(formsMonthRes),
  };
}

export async function getDailyActivity(days = 30): Promise<DailyActivity[]> {
  await requireAdminUser();
  const supabase = createSupabaseServiceClient();

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - days + 1);
  const sinceStr = since.toISOString();

  const readDates = async (table: string) => {
    const rows: { created_at: string }[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from(table).select("id,created_at")
        .gte("created_at", sinceStr).order("created_at").order("id").range(offset, offset + 499);
      if (error) throw new Error(error.message);
      rows.push(...(data ?? []));
      if (!data || data.length < 500) return rows;
    }
  };
  const [flights, forms, messages, users] = await Promise.all([
    readDates("flights"), readDates("form_instances"), readDates("community_messages"), readDates("profiles"),
  ]);

  const bucket = (rows: { created_at: string }[]) => {
    const map = new Map<string, number>();
    for (const r of rows) {
      const d = r.created_at.slice(0, 10);
      map.set(d, (map.get(d) ?? 0) + 1);
    }
    return map;
  };

  const flightMap = bucket(flights);
  const formMap = bucket(forms);
  const msgMap = bucket(messages);
  const userMap = bucket(users);

  const result: DailyActivity[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    result.push({
      date: key,
      flights: flightMap.get(key) ?? 0,
      forms: formMap.get(key) ?? 0,
      messages: msgMap.get(key) ?? 0,
      newUsers: userMap.get(key) ?? 0,
    });
  }
  return result;
}
