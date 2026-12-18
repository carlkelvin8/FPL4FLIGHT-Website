import { describe, it, expect } from "vitest";

import {
  hmacSha256Hex,
  parseSignatureHeader,
  timingSafeEqual,
  verifyPaymongoSignature,
} from "../../../supabase/functions/_shared/paymongo";

const SECRET = "whsec_test_secret";
const RAW_BODY = JSON.stringify({ data: { id: "evt_123", type: "checkout_session.payment.paid" } });

async function signedHeader(
  rawBody: string,
  timestamp: number,
  options: { secret?: string; slot?: "te" | "li" | "both" } = {},
): Promise<string> {
  const secret = options.secret ?? SECRET;
  const signature = await hmacSha256Hex(secret, `${timestamp}.${rawBody}`);
  const slot = options.slot ?? "both";
  if (slot === "te") return `t=${timestamp},te=${signature}`;
  if (slot === "li") return `t=${timestamp},li=${signature}`;
  return `t=${timestamp},te=${signature},li=${signature}`;
}

describe("hmacSha256Hex", () => {
  it("matches the RFC test vector for HMAC-SHA256", async () => {
    const digest = await hmacSha256Hex("key", "The quick brown fox jumps over the lazy dog");
    expect(digest).toBe(
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
  });

  it("returns 64 lowercase hex characters", async () => {
    const digest = await hmacSha256Hex(SECRET, RAW_BODY);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("parseSignatureHeader", () => {
  it("parses timestamp and signature slots", () => {
    const parts = parseSignatureHeader("t=1750000000,te=abc123,li=def456");
    expect(parts.get("t")).toBe("1750000000");
    expect(parts.get("te")).toBe("abc123");
    expect(parts.get("li")).toBe("def456");
  });

  it("ignores malformed chunks", () => {
    const parts = parseSignatureHeader("=orphan,noequals,te=keep");
    expect(parts.has("")).toBe(false);
    expect(parts.has("noequals")).toBe(false);
    expect(parts.get("te")).toBe("keep");
  });

  it("returns an empty map for an empty header", () => {
    expect(parseSignatureHeader("").size).toBe(0);
  });
});

describe("timingSafeEqual", () => {
  it("compares equal strings as true", () => {
    expect(timingSafeEqual("abc123", "abc123")).toBe(true);
  });

  it("rejects different lengths and different content", () => {
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
    expect(timingSafeEqual("abc123", "abc124")).toBe(false);
  });
});

describe("verifyPaymongoSignature", () => {
  const now = 1_750_000_000;

  it("accepts a correctly signed payload", async () => {
    const header = await signedHeader(RAW_BODY, now);
    const result = await verifyPaymongoSignature({
      secret: SECRET,
      signatureHeader: header,
      rawBody: RAW_BODY,
      nowSeconds: now,
    });
    expect(result).toBe(true);
  });

  it("accepts either the test or the live signature slot", async () => {
    const teHeader = await signedHeader(RAW_BODY, now, { slot: "te" });
    const liHeader = await signedHeader(RAW_BODY, now, { slot: "li" });
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: teHeader,
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(true);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: liHeader,
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(true);
  });

  it("rejects a wrong secret", async () => {
    const header = await signedHeader(RAW_BODY, now, { secret: "whsec_wrong" });
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: header,
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(false);
  });

  it("rejects a tampered body", async () => {
    const header = await signedHeader(RAW_BODY, now);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: header,
        rawBody: `${RAW_BODY} `,
        nowSeconds: now,
      }),
    ).toBe(false);
  });

  it("rejects timestamps outside the tolerance window", async () => {
    const header = await signedHeader(RAW_BODY, now);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: header,
        rawBody: RAW_BODY,
        nowSeconds: now + 301,
      }),
    ).toBe(false);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: header,
        rawBody: RAW_BODY,
        nowSeconds: now + 300,
      }),
    ).toBe(true);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: header,
        rawBody: RAW_BODY,
        nowSeconds: now - 301,
      }),
    ).toBe(false);
  });

  it("rejects missing secrets, headers and timestamps", async () => {
    expect(
      await verifyPaymongoSignature({
        secret: "",
        signatureHeader: await signedHeader(RAW_BODY, now),
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(false);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: null,
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(false);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: "te=abc",
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(false);
    expect(
      await verifyPaymongoSignature({
        secret: SECRET,
        signatureHeader: `te=${await hmacSha256Hex(SECRET, `${now}.${RAW_BODY}`)}`,
        rawBody: RAW_BODY,
        nowSeconds: now,
      }),
    ).toBe(false);
  });
});
