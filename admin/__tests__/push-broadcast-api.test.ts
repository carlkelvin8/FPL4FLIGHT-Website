import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  tokens: [] as Array<{ user_id: string; token: string }>,
}));

vi.mock("@/lib/supabase/server", () => ({
  requireAdminUser: vi.fn(() => Promise.resolve({ id: "admin" })),
  createSupabaseServerClient: () => ({ functions: { invoke: mocks.invoke } }),
  createSupabaseServiceClient: () => ({
    from: (table: string) => ({
      select: () => ({
        order: () => ({
          range: (from: number, to: number) =>
            Promise.resolve({
              data:
                table === "device_tokens"
                  ? mocks.tokens.slice(from, to + 1)
                  : mocks.tokens.map(({ user_id }) => ({ id: user_id })).slice(from, to + 1),
              error: null,
            }),
        }),
      }),
      insert: (rows: Array<{ user_id: string }>) => ({
        select: () =>
          Promise.resolve({
            data: rows.map(({ user_id }) => ({ id: `n-${user_id}`, user_id })),
            error: null,
          }),
      }),
      update: () => ({ in: () => Promise.resolve({ error: null }) }),
    }),
  }),
}));

import { POST } from "../app/api/v1/push-broadcast/route";

async function broadcast(): Promise<{ pushResult: { error?: string } | null }> {
  const response = await POST(
    new Request("http://localhost/api/v1/push-broadcast", {
      method: "POST",
      body: JSON.stringify({ title: "Notice", body: "Message", target: "all" }),
    }),
  );
  expect(response.status).toBe(200);
  const json = (await response.json()) as { data: { pushResult: { error?: string } | null } };
  return json.data;
}

const accepted = { data: { sent: 1, failed: 0, acceptedUserIds: ["u-0"] }, error: null };
const unavailable = { data: null, error: new Error("unavailable") };

describe("push broadcast failure reporting", () => {
  beforeEach(() => {
    mocks.invoke.mockReset();
    // 501 users are sent in two batches.
    mocks.tokens = Array.from({ length: 501 }, (_, i) => ({ user_id: `u-${i}`, token: `t-${i}` }));
  });

  it("reports no error when every batch is accepted", async () => {
    mocks.invoke.mockResolvedValue(accepted);
    expect((await broadcast()).pushResult?.error).toBeUndefined();
  });

  it("reports an error when the push service is unavailable", async () => {
    mocks.invoke.mockResolvedValue(unavailable);
    expect((await broadcast()).pushResult?.error).toContain("Push service unavailable");
  });

  it("reports an error when only some batches fail", async () => {
    mocks.invoke.mockResolvedValueOnce(accepted).mockResolvedValueOnce(unavailable);
    expect((await broadcast()).pushResult?.error).toContain("1 of 2 push batches failed");
  });

  it("reports devices rejected by the push provider", async () => {
    mocks.invoke
      .mockResolvedValueOnce({ data: { ...accepted.data, failed: 3 }, error: null })
      .mockResolvedValueOnce(accepted);
    expect((await broadcast()).pushResult?.error).toContain("3 device(s) rejected");
  });
});
