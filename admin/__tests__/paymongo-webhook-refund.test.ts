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

// Non-literal path: the Deno entry point is outside this app's TypeScript project.
const WEBHOOK_PATH = fileURLToPath(
  new URL("../../../supabase/functions/paymongo-webhook/index.ts", import.meta.url),
);
const ENV: Record<string, string> = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
  PAYMONGO_SECRET_KEY: "test-paymongo-key",
  PAYMONGO_WEBHOOK_SECRET: "test-webhook-secret",
};

function fakeService(result = "refund_queued", error: Error | null = null) {
  const rpc = vi.fn((name: string, _args: unknown) => {
    if (name === "begin_paymongo_event") return Promise.resolve({ data: "new", error: null });
    if (name === "record_paymongo_refund") return Promise.resolve({ data: { result }, error });
    return Promise.resolve({ data: null, error: null });
  });
  return { client: { rpc }, rpc };
}

/** `payment.refund.updated` carries a refund resource, not a payment. */
function refundRequest(): Request {
  const body = JSON.stringify({
    data: {
      id: "evt_1",
      type: "event",
      attributes: {
        type: "payment.refund.updated",
        data: {
          id: "ref_1",
          type: "refund",
          attributes: { payment_id: "pay_1", amount: 10000, status: "succeeded" },
        },
      },
    },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", ENV.PAYMONGO_WEBHOOK_SECRET ?? "")
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return new Request("https://supabase.test/functions/v1/paymongo-webhook", {
    method: "POST",
    headers: { "paymongo-signature": `t=${timestamp},te=${signature},li=` },
    body,
  });
}

async function deliver(service: ReturnType<typeof fakeService>): Promise<Response> {
  mocks.createClient.mockReturnValue(service.client);
  await import(/* @vite-ignore */ WEBHOOK_PATH);
  const handler = mocks.serve.mock.calls[0]?.[0];
  if (!handler) throw new Error("Webhook did not register a handler");
  return handler(refundRequest());
}

const expectedRefund = {
  p_refund_id: "ref_1",
  p_paymongo_payment_id: "pay_1",
  p_amount_centavos: 10000,
  p_status: "succeeded",
};

describe("PayMongo refund webhook", () => {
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

  it("acknowledges a refund after it was durably queued by PayMongo payment ID", async () => {
    const service = fakeService();
    const response = await deliver(service);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ outcome: "refund_queued" });
    expect(service.rpc).toHaveBeenCalledWith("record_paymongo_refund", expectedRefund);
    expect(service.rpc).toHaveBeenCalledWith("finish_paymongo_event", expect.objectContaining({ p_status: "processed" }));
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("acknowledges a refund reconciled against an existing payment", async () => {
    const response = await deliver(fakeService("fully_refunded"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ outcome: "refund_reconciled" });
  });

  it("asks PayMongo to redeliver when the refund transaction fails", async () => {
    const service = fakeService("refund_queued", new Error("Database unavailable"));
    const response = await deliver(service);
    expect(response.status).toBe(500);
    expect(service.rpc).toHaveBeenCalledWith(
      "finish_paymongo_event",
      expect.objectContaining({ p_status: "failed" }),
    );
  });
});
