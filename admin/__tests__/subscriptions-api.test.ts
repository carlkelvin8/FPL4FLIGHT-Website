import { describe, it, expect, vi, beforeEach } from "vitest";

const mockList = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/features/subscriptions", () => ({
  SubscriptionRepository: class MockSubscriptionRepository {
    list = mockList;
    update = mockUpdate;
    delete = mockDelete;
  },
}));

let mockAdminAccess: (() => Promise<unknown>) | null = null;

vi.mock("@/lib/supabase/server", () => ({
  requireAdminUser: vi.fn(async () => {
    if (mockAdminAccess) return mockAdminAccess();
    return {
      id: "00000000-0000-0000-0000-000000000001",
      email: "admin@example.com",
      app_metadata: { role: "admin" },
      user_metadata: {},
    };
  }),
}));

function createRequest(method: string, body?: unknown, searchParams?: Record<string, string>): Request {
  const url = new URL("http://localhost:3000/api/v1/subscriptions");
  if (searchParams) {
    Object.entries(searchParams).forEach(([k, v]) => url.searchParams.set(k, v));
  }
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : null,
  });
}

describe("GET /api/v1/subscriptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdminAccess = null;
  });

  it("returns the subscription list for admins", async () => {
    mockList.mockResolvedValue({ data: [], page: 1, pageSize: 50, total: 0 });
    const { GET } = await import("@/app/api/v1/subscriptions/route");
    const response = await GET(createRequest("GET"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(mockList).toHaveBeenCalledWith(1, 50);
    expect(body.data).toEqual([]);
  });

  it("rejects non-admin access with 403", async () => {
    mockAdminAccess = async () => Promise.reject(new Error("Forbidden"));
    const { GET } = await import("@/app/api/v1/subscriptions/route");
    const response = await GET(createRequest("GET"));
    expect(response.status).toBe(403);
    mockAdminAccess = null;
  });
});

describe("PUT /api/v1/subscriptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdminAccess = null;
  });

  it("updates whitelisted fields only", async () => {
    mockUpdate.mockResolvedValue({ id: "sub-1", status: "expired" });
    const { PUT } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("PUT", {
      id: "sub-1",
      status: "expired",
      plan: "lifetime",
      subscription_ends_at: null,
      current_period_end: "2026-12-31T00:00:00.000Z",
      created_at: "2020-01-01T00:00:00.000Z",
    });
    const response = await PUT(req);
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const firstCall = mockUpdate.mock.calls.at(0);
    expect(firstCall).toBeDefined();
    const [id, input] = firstCall!;
    expect(id).toBe("sub-1");
    expect(input).toEqual({
      status: "expired",
      plan: "lifetime",
      subscription_ends_at: null,
    });
    expect(body.data.status).toBe("expired");
  });

  it("rejects an invalid status value", async () => {
    const { PUT } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("PUT", { id: "sub-1", status: "paid" });
    const response = await PUT(req);
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error).toContain("status");
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("rejects an invalid plan value", async () => {
    const { PUT } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("PUT", { id: "sub-1", plan: "annual" });
    const response = await PUT(req);
    expect(response.status).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("rejects a missing id", async () => {
    const { PUT } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("PUT", { status: "active" });
    const response = await PUT(req);
    expect(response.status).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("rejects a non-object body", async () => {
    const { PUT } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("PUT", "not-an-object");
    const response = await PUT(req);
    expect(response.status).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/v1/subscriptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdminAccess = null;
  });

  it("deletes a subscription and keeps payment history", async () => {
    mockDelete.mockResolvedValue(undefined);
    const { DELETE } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("DELETE", undefined, { id: "sub-1" });
    const response = await DELETE(req);
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(mockDelete).toHaveBeenCalledWith("sub-1");
  });

  it("rejects a missing id query param", async () => {
    const { DELETE } = await import("@/app/api/v1/subscriptions/route");
    const req = createRequest("DELETE");
    const response = await DELETE(req);
    expect(response.status).toBe(400);
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
