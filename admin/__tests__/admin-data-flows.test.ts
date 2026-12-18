import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any>;
const state = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  queries: [] as any[],
  forbidden: false,
  failure: "",
  legacyBilling: false,
}));

vi.mock("@/lib/supabase/server", () => ({
  requireAdminUser: () => {
    if (state.forbidden) return Promise.reject(new Error("Forbidden"));
    return Promise.resolve({ id: "admin" });
  },
  createSupabaseServiceClient: () => ({ from: (table: string) => new Query(table) }),
}));

// Fixture-backed query adapter exercises full data sets and boundary conditions.
class Query {
  selection = "*";
  exact = false;
  head = false;
  offset = 0;
  end = Infinity;
  filters: ((row: Row) => boolean)[] = [];
  orders: { key: string; ascending: boolean }[] = [];
  orFilter = "";
  constructor(public table: string) { state.queries.push(this); }
  select(selection: string, options?: { count?: string; head?: boolean }) {
    this.selection = selection;
    this.exact = options?.count === "exact";
    this.head = options?.head ?? false;
    return this;
  }
  eq(key: string, value: unknown) { this.filters.push((row) => row[key] === value); return this; }
  in(key: string, values: unknown[]) { this.filters.push((row) => values.includes(row[key])); return this; }
  gte(key: string, value: string) { this.filters.push((row) => row[key] >= value); return this; }
  lt(key: string, value: string) { this.filters.push((row) => row[key] < value); return this; }
  ilikes: [string, string][] = [];
  ilike(key: string, pattern: string) { this.ilikes.push([key, pattern]); return this; }
  or(filter: string) { this.orFilter = filter; return this; }
  order(key: string, options?: { ascending?: boolean }) { this.orders.push({ key, ascending: options?.ascending ?? true }); return this; }
  range(from: number, to: number) { this.offset = from; this.end = to; return this; }
  limit(size: number) { this.end = size - 1; return this; }
  then(resolve: (value: any) => unknown, reject?: (error: unknown) => unknown) {
    if (state.failure === this.table) return Promise.resolve({ data: null, count: null, error: { message: "Database unavailable" } }).then(resolve, reject);
    if (state.legacyBilling && this.table === "payments" && ["plan", "reference_number"].includes(this.selection)) {
      return Promise.resolve({ data: null, count: null, error: { code: "42703", message: "Column missing" } }).then(resolve, reject);
    }
    const rows = [...(state.tables[this.table] ?? [])].filter((row) => this.filters.every((filter) => filter(row)));
    rows.sort((a, b) => {
      for (const { key, ascending } of this.orders) {
        const compare = typeof a[key] === "number" ? a[key] - b[key] : String(a[key]).localeCompare(String(b[key]));
        if (compare) return ascending ? compare : -compare;
      }
      return 0;
    });
    if (this.exact && this.offset > 0 && this.offset >= rows.length) {
      return Promise.resolve({ data: null, count: null, error: { code: "PGRST103", message: "Requested range not satisfiable" } }).then(resolve, reject);
    }
    return Promise.resolve({ data: this.head ? null : rows.slice(this.offset, this.end + 1), count: this.exact ? rows.length : null, error: null }).then(resolve, reject);
  }
}

import { listRecords, parseRecordQuery, readAll, recordSummary, searchPattern } from "@/features/records/repository";
import { dashboardMonths, getDashboardData } from "@/features/analytics/dashboard";
import { deleteSelected } from "@/lib/utils/bulk-delete";
import { getAnalyticsOverview, getDailyActivity } from "@/features/analytics/repository";
import { GET as dashboardGET } from "@/app/api/v1/dashboard/route";
import { GET as flightsGET } from "@/app/api/v1/flights/route";
import { GET as logbookGET } from "@/app/api/v1/pilot-logbook/route";

function input(table: "payments" | "flights", params = "") {
  const parsed = parseRecordQuery(table, new URLSearchParams(params));
  if (!parsed.success) throw new Error("Invalid fixture query");
  return parsed.data;
}

beforeEach(() => {
  state.tables = {};
  state.queries = [];
  state.forbidden = false;
  state.failure = "";
  state.legacyBilling = false;
});
afterEach(() => vi.useRealTimers());

describe("record pagination and search", () => {
  it("reaches records beyond the previous 50-row ceiling with global sorting and exact totals", async () => {
    state.tables.flights = Array.from({ length: 125 }, (_, index) => ({ id: String(index).padStart(4, "0"), date: `2026-${String(index).padStart(3, "0")}`, status: index % 2 ? "scheduled" : "completed" }));
    const result = await listRecords("flights", input("flights", "page=7&pageSize=10&sort=date&direction=asc&status=completed"));
    expect(result.total).toBe(63);
    expect(result.totalPages).toBe(7);
    expect(result.data.map((row) => row.id)).toEqual(["0120", "0122", "0124"]);
  });

  it("allows the UI to recover when deletions remove the last page", async () => {
    state.tables.flights = [{ id: "last", created_at: "2026-01-01" }];
    const result = await listRecords("flights", input("flights", "page=5&pageSize=10"));
    expect(result).toMatchObject({ data: [], total: 1, totalPages: 1 });
  });

  it("uses a database join for name searches and quotes punctuation as literal text", async () => {
    await listRecords("payments", input("payments", new URLSearchParams({ search: 'A,B("test")%_*' }).toString()));
    const query = state.queries.find((item) => item.exact);
    expect(query.selection).toContain("profile_match:profiles()");
    expect(query.orFilter).toContain("profile_match.not.is.null");
    expect(query.orFilter).toContain(`reference_number.ilike.${searchPattern('A,B("test")%_*')}`);
    expect(JSON.parse(searchPattern("100%_*"))).toBe("%100\\%\\_\\*%");
  });

  it("supports legacy billing schemas without failing every search", async () => {
    state.legacyBilling = true;
    await listRecords("payments", input("payments", "search=monthly"));
    const query = state.queries.find((item) => item.exact);
    expect(query.orFilter).not.toContain("reference_number.ilike");
    expect(query.orFilter).toContain("subscription_match.not.is.null");
  });

  it("sorts legacy plans through subscriptions and displays their actual plan", async () => {
    state.legacyBilling = true;
    state.tables.payments = [{ id: "payment", subscription_plan: { plan: "monthly" } }];
    const result = await listRecords("payments", input("payments", "sort=plan"));
    expect(result.data[0]?.plan).toBe("monthly");
    expect(state.queries.find((query) => query.exact)?.orders[0]?.key).toBe("subscription_plan(plan)");
  });

  it("searches numeric amounts exactly without inserting arbitrary text into a numeric filter", async () => {
    await listRecords("payments", input("payments", "search=10.20"));
    expect(state.queries.find((query) => query.exact)?.orFilter).toContain("amount.eq.10.2");
  });

  it.each(["page=0", "pageSize=101", "sort=password", "direction=invalid", "page=NaN"])("rejects invalid query %s", (params) => {
    expect(parseRecordQuery("payments", new URLSearchParams(params)).success).toBe(false);
  });

  it("rejects unauthorized access before reading service data", async () => {
    state.forbidden = true;
    await expect(listRecords("flights", input("flights"))).rejects.toThrow("Forbidden");
    expect(state.queries).toHaveLength(0);
  });
});

describe("admin API response contracts", () => {
  it("returns HTTP 400 for invalid pagination", async () => {
    const response = await flightsGET(new Request("http://localhost/api/v1/flights?pageSize=1000"));
    expect(response.status).toBe(400);
    expect(state.queries).toHaveLength(0);
  });

  it("returns HTTP 403 for unauthorized dashboard access", async () => {
    state.forbidden = true;
    expect((await dashboardGET()).status).toBe(403);
    expect(state.queries).toHaveLength(0);
  });

  it("reports dashboard query failures rather than a successful empty dashboard", async () => {
    state.failure = "profiles";
    const response = await dashboardGET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Database unavailable" });
  });
});

describe("complete aggregate data", () => {
  it("reads every page including more than 1000 rows", async () => {
    const rows = Array.from({ length: 1100 }, (_, index) => ({ id: String(index).padStart(5, "0") }));
    state.tables.payments = rows;
    const client = { from: (table: string) => new Query(table) };
    expect(await readAll(client as any, "payments", "id")).toEqual(rows);
  });

  it("keeps paid revenue separate by currency and includes paid records past page one", async () => {
    state.tables.payments = Array.from({ length: 550 }, (_, index) => ({ id: String(index), status: "pending", amount: 99, currency: "PHP" }));
    state.tables.payments.push({ id: "paid-php", status: "paid", amount: "10.20", currency: "PHP" }, { id: "paid-usd", status: "succeeded", amount: "0.10", currency: "USD" }, { id: "paid-usd-2", status: "paid", amount: "0.20", currency: "USD" });
    expect(await recordSummary("payments")).toEqual({ total: 553, paid: 3, revenue: { PHP: 10.2, USD: 0.3 } });
  });

  it("builds dashboard totals and charts from complete data rather than sample values", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-10T00:00:00Z"));
    state.tables.profiles = Array.from({ length: 75 }, (_, index) => ({ id: String(index), role: "pilot", created_at: "2025-12-31T16:00:00Z" }));
    state.tables.profiles.push({ id: "admin", role: "admin", created_at: "2025-12-31T15:59:59Z" });
    state.tables.form_instances = Array.from({ length: 550 }, (_, index) => ({ id: String(index), template_id: "template", status: "synced", created_at: "2026-01-01T00:00:00Z" }));
    state.tables.form_instances.push({ id: "draft", template_id: "template", status: "draft", created_at: "2026-01-01T00:00:00Z" });
    state.tables.form_templates = [{ id: "template", name: "Pilot Form" }];
    state.tables.subscriptions = Array.from({ length: 65 }, (_, index) => ({ id: String(index), status: "active", plan: "monthly" }));
    const result = await getDashboardData();
    expect(result).toMatchObject({ pilots: 75, activeSubs: 65, formsSubmitted: 550, flightsCount: 0 });
    expect(result.templateSubmissions[0]).toMatchObject({ name: "Pilot Form", submissions: 550 });
    expect(result.planData[0]?.value).toBe(65);
    expect(result.monthlyGrowth.at(-1)).toEqual({ month: "Jan 26", forms: 550, users: 75 });
    expect(result.monthlyGrowth.at(-2)).toEqual({ month: "Dec 25", forms: 0, users: 1 });
  });

  it("uses Manila month boundaries across the year transition", () => {
    const months = dashboardMonths(new Date("2025-12-31T16:00:00Z"));
    expect(months.at(-1)).toEqual({ month: "Jan 26", start: "2025-12-31T16:00:00.000Z", end: "2026-01-31T16:00:00.000Z" });
    expect(months[0]?.month).toBe("Aug 25");
  });

  it("surfaces database failures instead of reporting false zeroes", async () => {
    state.failure = "flights";
    await expect(getDashboardData()).rejects.toThrow("Database unavailable");
    await expect(recordSummary("flights")).rejects.toThrow("Database unavailable");
    await expect(getAnalyticsOverview()).rejects.toThrow("Database unavailable");
    await expect(getDailyActivity()).rejects.toThrow("Database unavailable");
  });

  it("keeps daily analytics accurate beyond the database response limit", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-10T12:00:00Z"));
    state.tables.flights = Array.from({ length: 1100 }, (_, index) => ({ id: String(index), created_at: "2026-01-10T00:00:00Z" }));
    const daily = await getDailyActivity(2);
    expect(daily.map((row) => [row.date, row.flights])).toEqual([["2026-01-09", 0], ["2026-01-10", 1100]]);
  });
});

describe("partial bulk deletion", () => {
  it("keeps HTTP and network failures available for retry", async () => {
    const result = await deleteSelected(["ok", "http-failed", "network-failed"], (id) => {
      if (id === "network-failed") return Promise.reject(new Error("Offline"));
      return Promise.resolve(id === "ok");
    });
    expect([...result.deleted]).toEqual(["ok"]);
    expect([...result.failed]).toEqual(["http-failed", "network-failed"]);
    expect(["ok", "http-failed", "network-failed"].filter((id) => !result.deleted.has(id))).toEqual(["http-failed", "network-failed"]);
  });
});

describe("pilot logbook list", () => {
  const list = (params: string) => logbookGET(new Request(`https://admin.test/api/v1/pilot-logbook?${params}`));

  it("searches pilot names and text columns, never the UUID column", async () => {
    expect((await list("search=Ana")).status).toBe(200);
    expect(state.queries).toHaveLength(2);
    // The total must use the same filter as the rows.
    for (const query of state.queries) {
      expect(query.selection).toContain("profile_match:profiles()");
      expect(query.ilikes).toEqual([["profile_match.full_name", "%Ana%"]]);
      expect(query.orFilter.split(",")).toEqual([
        "route.ilike.*Ana*", "departure.ilike.*Ana*", "arrival.ilike.*Ana*",
        "aircraft_id.ilike.*Ana*", "aircraft_type.ilike.*Ana*", "profile_match.not.is.null",
      ]);
    }
  });

  it("sorts by pilot name with a stable order between pages", async () => {
    expect((await list("sort=user_id&direction=asc")).status).toBe(200);
    expect(state.queries[1].selection).toBe("*,profiles(full_name)");
    expect(state.queries[1].orders).toEqual([
      { key: "profiles(full_name)", ascending: true }, { key: "id", ascending: true },
    ]);
  });

  it("still rejects unknown sort fields", async () => {
    expect((await list("sort=remarks")).status).toBe(400);
  });
});
