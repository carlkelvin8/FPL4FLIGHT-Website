import { describe, it, expect, vi, afterEach } from "vitest";

import { PLAN_LIST } from "@pilotforms/shared";

import {
  createCheckoutSession,
  extractPaidPayment,
  getCheckoutSession,
  isPaidStatus,
  normalizeRawPayment,
  resolvePaidFromSession,
  type PaymongoCheckoutSession,
} from "../../../supabase/functions/_shared/paymongo";

function session(overrides: Partial<PaymongoCheckoutSession> = {}): PaymongoCheckoutSession {
  return {
    id: "cs_test_1",
    status: "pending",
    checkoutUrl: null,
    amountCentavos: null,
    metadata: {},
    paymentMethodUsed: null,
    payments: [],
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isPaidStatus", () => {
  it("accepts only settled statuses", () => {
    expect(isPaidStatus("paid")).toBe(true);
    expect(isPaidStatus("succeeded")).toBe(true);
    for (const status of [
      "pending",
      "processing",
      "failed",
      "cancelled",
      "expired",
      "unknown",
      "",
      null,
      undefined,
    ]) {
      expect(isPaidStatus(status)).toBe(false);
    }
  });
});

describe("extractPaidPayment", () => {
  it("returns an explicitly paid payment", () => {
    const paid = extractPaidPayment(
      session({
        status: "paid",
        paymentMethodUsed: "gcash",
        payments: [
          { id: "pay_1", status: "paid", paidAt: "2026-09-27T10:00:00.000Z", method: "gcash" },
        ],
      }),
    );
    expect(paid).not.toBeNull();
    expect(paid?.id).toBe("pay_1");
    expect(paid?.paidAt).toBe("2026-09-27T10:00:00.000Z");
  });

  it("never treats a pending payment as paid, even on a paid session (regression)", () => {
    expect(
      extractPaidPayment(
        session({
          status: "paid",
          payments: [{ id: "pay_1", status: "pending", paidAt: null, method: null }],
        }),
      ),
    ).toBeNull();
  });

  it("never treats failed/cancelled/processing payments as paid", () => {
    for (const status of ["failed", "cancelled", "processing", "expired", "unknown", null]) {
      expect(
        extractPaidPayment(
          session({
            status: "paid",
            payments: [{ id: "pay_1", status, paidAt: null, method: null }],
          }),
        ),
      ).toBeNull();
    }
  });

  it("returns null when the session carries no payments", () => {
    expect(extractPaidPayment(session({ status: "paid" }))).toBeNull();
    expect(extractPaidPayment(session())).toBeNull();
  });

  it("prefers the paid entry when mixed with pending ones", () => {
    const paid = extractPaidPayment(
      session({
        status: "paid",
        payments: [
          { id: "pay_pending", status: "pending", paidAt: null, method: null },
          { id: "pay_paid", status: "paid", paidAt: "2026-09-27T11:00:00.000Z", method: "card" },
        ],
      }),
    );
    expect(paid?.id).toBe("pay_paid");
  });

  it("falls back to the session method when the payment omits one", () => {
    const paid = extractPaidPayment(
      session({
        status: "paid",
        paymentMethodUsed: "qrph",
        payments: [{ id: "pay_1", status: "paid", paidAt: null, method: null }],
      }),
    );
    expect(paid?.method).toBe("qrph");
    expect(paid?.paidAt).toBeTruthy();
  });
});

describe("resolvePaidFromSession", () => {
  it("activates on an embedded paid payment without a remote call", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const resolved = await resolvePaidFromSession(
      "sk_test",
      session({
        status: "paid",
        payments: [
          { id: "pay_1", status: "paid", paidAt: "2026-09-27T10:00:00.000Z", method: "gcash" },
        ],
      }),
    );
    expect(resolved?.id).toBe("pay_1");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns null for a pending session without contacting PayMongo", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const resolved = await resolvePaidFromSession(
      "sk_test",
      session({
        status: "pending",
        payments: [{ id: "pay_1", status: "pending", paidAt: null, method: null }],
      }),
    );
    expect(resolved).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("confirms a session-level paid status against the PayMongo payment", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        data: {
          id: "pay_1",
          attributes: { status: "paid", paid_at: 1790000000, source: { type: "gcash" } },
        },
      }),
    );
    const resolved = await resolvePaidFromSession(
      "sk_test",
      session({
        status: "paid",
        paymentMethodUsed: "gcash",
        payments: [{ id: "pay_1", status: "pending", paidAt: null, method: null }],
      }),
    );
    expect(resolved).not.toBeNull();
    expect(resolved?.id).toBe("pay_1");
    expect(resolved?.status).toBe("paid");
    expect(resolved?.method).toBe("gcash");
  });

  it("fails closed when the remote payment contradicts the session (still pending)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ data: { id: "pay_1", attributes: { status: "pending" } } }),
    );
    const resolved = await resolvePaidFromSession(
      "sk_test",
      session({
        status: "paid",
        payments: [{ id: "pay_1", status: "pending", paidAt: null, method: null }],
      }),
    );
    expect(resolved).toBeNull();
  });

  it("fails closed when the remote lookup errors", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network down"));
    const resolved = await resolvePaidFromSession(
      "sk_test",
      session({
        status: "paid",
        payments: [{ id: "pay_1", status: "pending", paidAt: null, method: null }],
      }),
    );
    expect(resolved).toBeNull();
  });

  it.each([
    ["no payment is embedded", "sk_test", []],
    [
      "the embedded payment has no id",
      "sk_test",
      [{ id: null, status: "pending", paidAt: null, method: null }],
    ],
    [
      "no secret key is available to confirm it",
      null,
      [{ id: "pay_1", status: "pending", paidAt: null, method: null }],
    ],
  ])("fails closed on a session-level paid status when %s", async (_case, secretKey, payments) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const resolved = await resolvePaidFromSession(
      secretKey,
      session({ status: "paid", paymentMethodUsed: "card", payments }),
    );
    expect(resolved).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("createCheckoutSession", () => {
  function mockFetchOnce(body: unknown, status = 200): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(body, status)));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  const baseInput = {
    secretKey: "sk_test_key",
    itemName: "Monthly",
    referenceNumber: "FPL-test-1",
    successUrl: "fpl4flight://billing-result?status=success&ref=FPL-test-1",
    cancelUrl: "fpl4flight://billing-result?status=cancelled&ref=FPL-test-1",
    metadata: { user_id: "user-1", plan: "monthly" },
  };

  it("sends the server-chosen centavos amount, PHP currency, and server-built URLs", async () => {
    const fetchMock = mockFetchOnce({
      data: {
        id: "cs_test_9",
        attributes: {
          status: "pending",
          checkout_url: "https://checkout.paymongo.com/session/1",
          line_items: [{ amount: 57500 }],
          metadata: { user_id: "user-1" },
          payments: [],
        },
      },
    });

    const result = await createCheckoutSession({ ...baseInput, amountCentavos: 57500 });
    expect(result.id).toBe("cs_test_9");
    expect(result.checkoutUrl).toBe("https://checkout.paymongo.com/session/1");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit | undefined];
    expect(String(url)).toBe("https://api.paymongo.com/v2/checkout_sessions");
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${btoa("sk_test_key:")}`);

    const body = JSON.parse(String(init?.body)) as {
      data: { attributes: Record<string, unknown> };
    };
    const attrs = body.data.attributes;
    expect(attrs.line_items).toEqual([
      { amount: 57500, currency: "PHP", description: "Monthly", name: "Monthly", quantity: 1 },
    ]);
    expect(attrs.payment_method_types).toEqual(["card", "gcash", "qrph"]);
    expect(attrs.reference_number).toBe("FPL-test-1");
    expect(String(attrs.success_url)).toContain("fpl4flight://billing-result");
    expect(attrs.metadata).toEqual({ user_id: "user-1", plan: "monthly" });
    expect(attrs.amount).toBeUndefined();
  });

  it("carries every catalog plan's centavo amount through unchanged", async () => {
    const expectedAmounts = PLAN_LIST.map((plan) => plan.amountCentavos);
    expect(expectedAmounts).toEqual([57500, 97500, 149500, 550000]);
    for (const plan of PLAN_LIST) {
      expect(Math.round(plan.price * 100)).toBe(plan.amountCentavos);
    }

    for (const amount of expectedAmounts) {
      const fetchMock = mockFetchOnce({
        data: { id: `cs_${amount}`, attributes: { status: "pending", payments: [] } },
      });
      await createCheckoutSession({ ...baseInput, amountCentavos: amount });
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit | undefined];
      const body = JSON.parse(String(init?.body)) as {
        data: { attributes: { line_items: Array<{ amount: number; currency: string }> } };
      };
      expect(body.data.attributes.line_items[0]?.amount).toBe(amount);
      expect(body.data.attributes.line_items[0]?.currency).toBe("PHP");
    }
  });

  it("surfaces PayMongo validation errors", async () => {
    mockFetchOnce({ errors: [{ detail: "amount is invalid" }] }, 422);
    await expect(createCheckoutSession({ ...baseInput, amountCentavos: 1 })).rejects.toThrow(
      "amount is invalid",
    );
  });

  it("surfaces plain HTTP failures without a detail payload", async () => {
    mockFetchOnce({}, 500);
    await expect(createCheckoutSession({ ...baseInput, amountCentavos: 57500 })).rejects.toThrow(
      "PayMongo request failed with status 500",
    );
  });
});

describe("getCheckoutSession", () => {
  it("returns null on 404 (session no longer exists)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(jsonResponse({}, 404))),
    );
    await expect(getCheckoutSession("sk_test", "cs_missing")).resolves.toBeNull();
  });

  it("normalizes status, URL, amount and payments", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            data: {
              id: "cs_1",
              attributes: {
                status: "paid",
                checkout_url: "https://checkout.paymongo.com/x",
                line_items: [{ amount: 97500 }],
                metadata: { user_id: "u" },
                payment_method_used: "gcash",
                payments: [{ id: "pay_1", attributes: { status: "paid" } }],
              },
            },
          }),
        ),
      ),
    );
    const result = await getCheckoutSession("sk_test", "cs_1");
    expect(result?.status).toBe("paid");
    expect(result?.amountCentavos).toBe(97500);
    expect(result?.payments[0]?.status).toBe("paid");
    expect(result?.payments[0]?.id).toBe("pay_1");
  });
});

describe("normalizeRawPayment", () => {
  it("converts unix-second paid_at to an ISO timestamp", () => {
    const normalized = normalizeRawPayment({
      id: "pay_1",
      attributes: { status: "paid", paid_at: 1790000000, source: { type: "gcash" } },
    });
    expect(normalized.status).toBe("paid");
    expect(normalized.paidAt).toBe(new Date(1790000000 * 1000).toISOString());
    expect(normalized.method).toBe("gcash");
  });

  it("tolerates malformed payloads", () => {
    const normalized = normalizeRawPayment(undefined);
    expect(normalized.id).toBeNull();
    expect(normalized.status).toBeNull();
    expect(normalized.paidAt).toBeNull();
    expect(normalized.method).toBeNull();
  });
});
