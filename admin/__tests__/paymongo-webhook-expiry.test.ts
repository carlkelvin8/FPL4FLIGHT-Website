import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  serve: vi.fn<(handler: (req: Request) => Promise<Response>) => void>(),
  createClient: vi.fn(),
}));

vi.mock("https://deno.land/std@0.224.0/http/server.ts", () => ({ serve: mocks.serve }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({ createClient: mocks.createClient }));

// Non-literal path: the Deno entry point is outside this app's TypeScript project.
const WEBHOOK_PATH = fileURLToPath(
  new URL("../../../supabase/functions/paymongo-webhook/index.ts", import.meta.url),
);
const WEBHOOK_SECRET = "test-webhook-secret";

const ENV: Record<string, string> = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
  PAYMONGO_SECRET_KEY: "test-paymongo-key",
  PAYMONGO_WEBHOOK_SECRET: WEBHOOK_SECRET,
};

/** Only the checkout session id matches a stored row, so PayMongo must be consulted. */
function fakeService(status: string) {
  const update = vi.fn();
  const rpc = vi.fn((name: string) =>
    Promise.resolve({ data: name === "begin_paymongo_event" ? "claimed" : null, error: null }),
  );
  const from = () => ({
    select: () => ({
      eq: (column: string, value: string) => ({
        maybeSingle: () =>
          Promise.resolve({
            data:
              column === "checkout_session_id" && value === "cs_1"
                ? { id: "payment-1", status }
                : null,
            error: null,
          }),
      }),
    }),
    update: (values: unknown) => {
      update(values);
      return { eq: () => ({ eq: () => Promise.resolve({ error: null }) }) };
    },
  });
  return { client: { from, rpc }, rpc, update };
}

function expiryRequest(secret = WEBHOOK_SECRET): Request {
  const body = JSON.stringify({
    data: {
      id: "evt_1",
      type: "event",
      attributes: {
        type: "checkout_session.expired",
        livemode: false,
        data: { id: "pay_1", attributes: {} },
      },
    },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return new Request("https://supabase.test/functions/v1/paymongo-webhook", {
    method: "POST",
    headers: { "paymongo-signature": `t=${timestamp},te=${signature},li=` },
    body,
  });
}

async function loadHandler(): Promise<(req: Request) => Promise<Response>> {
  await import(/* @vite-ignore */ WEBHOOK_PATH);
  const handler = mocks.serve.mock.calls[0]?.[0];
  if (!handler) throw new Error("Webhook did not register a handler");
  return handler;
}

describe("PayMongo checkout expiry webhook", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.serve.mockReset();
    mocks.createClient.mockReset();
    vi.stubGlobal("Deno", { env: { get: (name: string) => ENV[name] } });
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({ data: { id: "pay_1", attributes: { checkout_session_id: "cs_1" } } }),
          ),
        ),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the billing environment to resolve and cancel the pending payment", async () => {
    const service = fakeService("pending");
    mocks.createClient.mockReturnValue(service.client);
    const handler = await loadHandler();

    const response = await handler(expiryRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      outcome: "checkout_expired",
      payment_id: "payment-1",
    });
    expect(service.update).toHaveBeenCalledWith({
      status: "cancelled",
      failure_reason: "Checkout session expired",
    });
  });

  it("never cancels a payment that is already paid", async () => {
    const service = fakeService("paid");
    mocks.createClient.mockReturnValue(service.client);
    const handler = await loadHandler();

    const response = await handler(expiryRequest());

    expect(await response.json()).toMatchObject({ outcome: "ignored", reason: "not_pending" });
    expect(service.update).not.toHaveBeenCalled();
  });

  it("rejects an expiry event with a forged signature before touching the database", async () => {
    const handler = await loadHandler();

    const response = await handler(expiryRequest("wrong-secret"));

    expect(response.status).toBe(401);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
