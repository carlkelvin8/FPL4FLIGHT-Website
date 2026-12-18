import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  serve: vi.fn<(handler: (req: Request) => Promise<Response>) => void>(),
  createClient: vi.fn(),
  fetch: vi.fn<(url: string) => Promise<Response>>(),
}));

vi.mock("https://deno.land/std@0.224.0/http/server.ts", () => ({ serve: mocks.serve }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({ createClient: mocks.createClient }));

// Non-literal paths: the Deno entry points are outside this app's TypeScript project.
const functionPath = (name: string) =>
  fileURLToPath(new URL(`../../../supabase/functions/${name}/index.ts`, import.meta.url));

const ENV: Record<string, string> = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
  PAYMONGO_SECRET_KEY: "test-paymongo-key",
  PAYMONGO_WEBHOOK_SECRET: "test-webhook-secret",
};

const REFUND = {
  id: "ref_1",
  type: "refund",
  attributes: { amount: 10000, payment_id: "pay_1", status: "succeeded" },
};

/** One stored payment. Like the database, a full refund blocks activation. */
function fakeService(status: string, userId: string | null = "user-1") {
  const notify = vi.fn((_row: unknown, _options: unknown) => Promise.resolve({ error: null }));
  const payment = { id: "payment-1", user_id: userId, status, amount: 100, checkout_session_id: "cs_1", reference_number: "R1" };
  const rpc = vi.fn((name: string, _args: unknown) => {
    let data: unknown = null;
    if (name === "begin_paymongo_event") data = "claimed";
    if (name === "reconcile_paymongo_refund") {
      payment.status = "refunded";
      data = { result: "fully_refunded" };
    }
    if (name === "activate_subscription_from_payment") {
      if (payment.status === "refunded") data = { result: "not_activatable" };
      else {
        payment.status = "paid";
        data = { result: userId ? "activated" : "account_deleted" };
      }
    }
    return Promise.resolve({ data, error: null });
  });
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: () => query,
      upsert: notify,
      maybeSingle: () => Promise.resolve({ data: table === "payments" ? { ...payment } : { id: "sub-1" }, error: null }),
    };
    return query;
  };
  const auth = { getUser: () => Promise.resolve({ data: { user: { id: "user-1" } }, error: null }) };
  return { client: { from, rpc, auth }, rpc, notify };
}

function mockPaymongo(refunds: () => Response) {
  mocks.fetch.mockImplementation((url) =>
    Promise.resolve(
      url.includes("/refunds")
        ? refunds()
        : Response.json({
            data: {
              id: "cs_1",
              attributes: { status: "active", payments: [{ id: "pay_1", attributes: { status: "paid" } }] },
            },
          }),
    ),
  );
}

async function loadHandler(name: string, client: object) {
  mocks.createClient.mockReturnValue(client);
  await import(/* @vite-ignore */ functionPath(name));
  const handler = mocks.serve.mock.calls[0]?.[0];
  if (!handler) throw new Error(`${name} did not register a handler`);
  return handler;
}

async function call(name: string, service: ReturnType<typeof fakeService>, request: Request) {
  return (await loadHandler(name, service.client))(request);
}

function deliverPaid(service: ReturnType<typeof fakeService>) {
  const body = JSON.stringify({
    data: {
      id: "evt_1",
      type: "event",
      attributes: { type: "payment.paid", data: { id: "pay_1", attributes: { status: "paid" } } },
    },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", ENV.PAYMONGO_WEBHOOK_SECRET ?? "")
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return call("paymongo-webhook", service, new Request("https://supabase.test/webhook", {
    method: "POST",
    headers: { "paymongo-signature": `t=${timestamp},te=${signature},li=` },
    body,
  }));
}

function verify(service: ReturnType<typeof fakeService>, action = "verify") {
  return call("paymongo-checkout", service, new Request("https://supabase.test/checkout", {
    method: "POST",
    headers: { Authorization: "Bearer test-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action, payment_id: "payment-1" }),
  }));
}

const calledRpcs = (service: ReturnType<typeof fakeService>) => service.rpc.mock.calls.map(([name]) => name);

describe("late activation of a closed payment", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.serve.mockReset();
    mocks.createClient.mockReset();
    mocks.fetch.mockReset();
    vi.stubGlobal("Deno", { env: { get: (name: string) => ENV[name] } });
    vi.stubGlobal("fetch", mocks.fetch);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(["cancelled", "failed"])("webhook does not activate a %s payment that was refunded", async (status) => {
    mockPaymongo(() => Response.json({ has_more: false, data: [REFUND] }));
    const service = fakeService(status);
    const response = await deliverPaid(service);

    expect(await response.json()).toMatchObject({ outcome: "not_activatable" });
    expect(service.notify).not.toHaveBeenCalled();
    expect(service.rpc).toHaveBeenCalledWith("reconcile_paymongo_refund", {
      p_refund_id: "ref_1",
      p_payment_id: "payment-1",
      p_amount_centavos: 10000,
      p_status: "succeeded",
    });
    const url = new URL(mocks.fetch.mock.calls[0]?.[0] ?? "");
    expect(url.pathname).toBe("/refunds");
    expect(url.searchParams.get("data.attributes.payment_id")).toBe("pay_1");
  });

  it("webhook still activates a cancelled payment that was not refunded", async () => {
    mockPaymongo(() => Response.json({ has_more: false, data: [] }));
    const response = await deliverPaid(fakeService("cancelled"));
    expect(await response.json()).toMatchObject({ outcome: "activated" });
  });

  it.each([["pending", "activated"], ["paid", "already_paid"]])(
    "webhook confirms a %s payment to its owner once",
    async (status, outcome) => {
      const service = fakeService(status);
      const response = await deliverPaid(service);

      expect(await response.json()).toMatchObject({ outcome });
      expect(service.notify).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ user_id: "user-1", source_key: "payment-confirmed:payment-1" }),
        { onConflict: "source_key", ignoreDuplicates: true },
      );
    },
  );

  it.each([["pending", "account_deleted"], ["paid", "already_paid"]])(
    "webhook accepts a %s payment whose account was deleted without notifying anyone",
    async (status, outcome) => {
      const service = fakeService(status, null);
      const response = await deliverPaid(service);

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ outcome });
      expect(service.notify).not.toHaveBeenCalled();
    },
  );

  it("webhook activates a pending payment without a refund lookup", async () => {
    const response = await deliverPaid(fakeService("pending"));
    expect(await response.json()).toMatchObject({ outcome: "activated" });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["the lookup fails", () => new Response("{}", { status: 503 })],
    ["the list is missing", () => Response.json({})],
    ["the list is incomplete", () => Response.json({ has_more: true, data: [] })],
    [
      "a refund belongs to another payment",
      () => Response.json({ data: [{ ...REFUND, attributes: { ...REFUND.attributes, payment_id: "pay_2" } }] }),
    ],
  ])("webhook asks for redelivery when %s", async (_case, refunds) => {
    mockPaymongo(refunds);
    const service = fakeService("cancelled");
    const response = await deliverPaid(service);

    expect(response.status).toBe(500);
    expect(calledRpcs(service)).not.toContain("reconcile_paymongo_refund");
    expect(calledRpcs(service)).not.toContain("activate_subscription_from_payment");
  });

  it("verify does not activate a cancelled payment that was refunded", async () => {
    mockPaymongo(() => Response.json({ has_more: false, data: [REFUND] }));
    const response = await verify(fakeService("cancelled"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ result: "refunded", payment: { status: "refunded" } });
  });

  it("verify reports an unknown result when the refund lookup fails", async () => {
    mockPaymongo(() => new Response("{}", { status: 503 }));
    const service = fakeService("cancelled");
    const response = await verify(service);
    expect(await response.json()).toMatchObject({ result: "unknown" });
    expect(calledRpcs(service)).not.toContain("activate_subscription_from_payment");
  });

  it("verify activates a pending payment without a refund lookup", async () => {
    mockPaymongo(() => new Response("{}", { status: 503 }));
    const response = await verify(fakeService("pending"));
    expect(await response.json()).toMatchObject({ result: "paid" });
  });

  it("returns the stored refunded status without contacting PayMongo", async () => {
    const response = await verify(fakeService("refunded"));
    expect(await response.json()).toMatchObject({ result: "refunded", payment: { status: "refunded" } });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("returns paid when a cancellation request arrives after payment", async () => {
    const response = await verify(fakeService("paid"), "cancel");
    expect(await response.json()).toMatchObject({ result: "paid", payment: { status: "paid" } });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});

function checkoutClient() {
  const payment: Record<string, unknown> = {
    id: "payment-1", user_id: "user-1", status: "pending", plan: "monthly",
    checkout_session_id: null, reference_number: "R1", checkout_creation_token: null,
  };
  const { client } = fakeService("pending");
  return {
    ...client,
    payment,
    from(table: string) {
      const filters: Array<() => boolean> = [];
      let patch: Record<string, unknown> | undefined;
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: (key: string, value: unknown) => { filters.push(() => payment[key] === value); return query; },
        is: (key: string, value: unknown) => query.eq(key, value),
        or: () => { filters.push(() => !payment.checkout_creation_token); return query; },
        update: (values: Record<string, unknown>) => { patch = values; return query; },
        maybeSingle() {
          if (table === "subscriptions") return Promise.resolve({ data: { id: "sub-1" }, error: null });
          if (!filters.every((matches) => matches())) return Promise.resolve({ data: null, error: null });
          Object.assign(payment, patch);
          return Promise.resolve({ data: { ...payment }, error: null });
        },
        then: (resolve: (value: unknown) => void) => query.maybeSingle().then(resolve),
      };
      return query;
    },
  };
}

describe("checkout session publication", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.serve.mockReset();
    mocks.createClient.mockReset();
    mocks.fetch.mockReset();
    vi.stubGlobal("Deno", { env: { get: (name: string) => ENV[name] } });
    vi.stubGlobal("fetch", mocks.fetch);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const start = () => new Request("https://supabase.test/checkout", {
    method: "POST", headers: { Authorization: "Bearer test-token" },
    body: JSON.stringify({ action: "create", plan: "monthly" }),
  });
  const session = () => Response.json({
    data: { id: "cs_1", attributes: {
      status: "active", checkout_url: "https://checkout.test/cs_1",
      line_items: [{ amount: 57500 }],
    } },
  });

  it("creates one PayMongo session for two concurrent requests and reuses it on retry", async () => {
    const handler = await loadHandler("paymongo-checkout", checkoutClient());
    mocks.fetch.mockImplementation(() => Promise.resolve(session()));
    const responses = await Promise.all([handler(start()), handler(start())]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const retry = await handler(start());
    expect(await retry.json()).toMatchObject({ checkout_session_id: "cs_1", reused: true });
    expect(mocks.fetch.mock.calls.map(([url]) => new URL(url).pathname))
      .toEqual(["/v2/checkout_sessions", "/v1/checkout_sessions/cs_1"]);
  });

  it("releases a failed creation so the next request can publish a session", async () => {
    const handler = await loadHandler("paymongo-checkout", checkoutClient());
    mocks.fetch.mockResolvedValueOnce(new Response("{}", { status: 503 })).mockResolvedValueOnce(session());
    expect((await handler(start())).status).toBe(502);
    expect(await (await handler(start())).json()).toMatchObject({ checkout_session_id: "cs_1" });
  });

  it("expires a session that completed after its creation lease was replaced", async () => {
    const client = checkoutClient();
    const handler = await loadHandler("paymongo-checkout", client);
    mocks.fetch.mockImplementationOnce(() => {
      client.payment.checkout_creation_token = "replacement";
      return Promise.resolve(session());
    });
    mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 200 }));
    expect((await handler(start())).status).toBe(409);
    expect(mocks.fetch.mock.calls.map(([url]) => new URL(url).pathname))
      .toEqual(["/v2/checkout_sessions", "/v1/checkout_sessions/cs_1/expire"]);
    expect(client.payment).toMatchObject({
      checkout_session_id: null,
      checkout_creation_token: "replacement",
    });
  });

  it("sends a completed but locally pending checkout directly to verification", async () => {
    const handler = await loadHandler("paymongo-checkout", checkoutClient());
    const paid = Response.json({ data: { id: "cs_1", attributes: {
      status: "active", checkout_url: "https://checkout.test/cs_1",
      payments: [{ id: "pay_1", attributes: { status: "paid" } }],
    } } });
    mocks.fetch.mockResolvedValueOnce(session()).mockResolvedValueOnce(paid);
    expect((await handler(start())).status).toBe(200);
    expect(await (await handler(start())).json()).toMatchObject({ checkout_session_id: "cs_1", verify_only: true });
  });
});
