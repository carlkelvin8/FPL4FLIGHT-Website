import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  updateUser: vi.fn(),
  mfa: { getAuthenticatorAssuranceLevel: vi.fn(), challengeAndVerify: vi.fn() },
}));
const passwordCheck = vi.hoisted(() => ({ signInWithPassword: vi.fn(), signOut: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: () => Promise.resolve({ getAll: () => [], set: vi.fn() }) }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: passwordCheck }) }));

import { POST as changePassword } from "@/app/api/v1/profile/password/route";
import { signIn, verifySignInCode } from "@/features/auth/actions";
import { requireAdminUser } from "@/lib/supabase/server";
import { proxy } from "@/proxy";

const factor = (id: string, status = "verified") => ({ id, status, factor_type: "totp" });

function signedIn({ factors = [factor("f1")], level = "aal1", role = "admin" } = {}) {
  const user = { id: "admin-1", email: "admin@example.com", app_metadata: { role }, factors };
  auth.getUser.mockResolvedValue({ data: { user }, error: null });
  auth.signInWithPassword.mockResolvedValue({ data: { user }, error: null });
  auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: level }, error: null });
}

const credentials = () => {
  const form = new FormData();
  form.set("email", "admin@example.com");
  form.set("password", "test-password");
  return form;
};

describe("admin two-step verification", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
    auth.mfa.challengeAndVerify.mockResolvedValue({ error: null });
  });

  it("blocks pages, APIs and server actions until the second step is done", async () => {
    signedIn();
    const page = await proxy(new NextRequest("https://admin.test/users"));
    expect(page.headers.get("location")).toContain("/login?redirect=%2Fusers");
    expect((await proxy(new NextRequest("https://admin.test/api/v1/users"))).status).toBe(401);
    await expect(requireAdminUser()).rejects.toThrow("Forbidden");
  });

  it("blocks access when the assurance level cannot be read", async () => {
    signedIn();
    auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: null, error: { message: "failed" } });
    await expect(requireAdminUser()).rejects.toThrow("Forbidden");
  });

  it.each([
    ["the second step is done", { level: "aal2" }],
    ["no authenticator is set up", { factors: [] }],
    ["authenticator setup was never finished", { factors: [factor("f1", "unverified")] }],
  ])("allows access when %s", async (_case, session) => {
    signedIn(session);
    expect((await proxy(new NextRequest("https://admin.test/users"))).headers.get("location")).toBeNull();
    await expect(requireAdminUser()).resolves.toMatchObject({ id: "admin-1" });
  });

  it("asks for a code after the password only when an authenticator is set up", async () => {
    signedIn();
    await expect(signIn({ error: null, success: false }, credentials())).resolves.toEqual({ error: null, success: false, codeRequired: true });
    signedIn({ factors: [] });
    await expect(signIn({ error: null, success: false }, credentials())).resolves.toEqual({ error: null, success: true });
  });

  it("accepts a code from any verified authenticator", async () => {
    signedIn({ factors: [factor("old", "unverified"), factor("f1"), factor("f2")] });
    auth.mfa.challengeAndVerify.mockResolvedValueOnce({ error: { status: 422 } });
    await expect(verifySignInCode("123 456")).resolves.toEqual({ error: null, success: true });
    expect(auth.mfa.challengeAndVerify.mock.calls).toEqual([
      [{ factorId: "f1", code: "123456" }],
      [{ factorId: "f2", code: "123456" }],
    ]);
  });

  it("rejects wrong, malformed and rate-limited codes", async () => {
    signedIn();
    await expect(verifySignInCode("12ab")).resolves.toMatchObject({ success: false });
    expect(auth.mfa.challengeAndVerify).not.toHaveBeenCalled();
    auth.mfa.challengeAndVerify.mockResolvedValue({ error: { status: 422 } });
    await expect(verifySignInCode("123456")).resolves.toMatchObject({ success: false, error: expect.stringContaining("incorrect") });
    auth.mfa.challengeAndVerify.mockResolvedValue({ error: { status: 429 } });
    await expect(verifySignInCode("123456")).resolves.toMatchObject({ success: false, error: expect.stringContaining("Too many") });
  });

  it("refuses a code from an account that is not an admin", async () => {
    signedIn({ role: "pilot" });
    await expect(verifySignInCode("123456")).resolves.toMatchObject({ success: false });
    expect(auth.mfa.challengeAndVerify).not.toHaveBeenCalled();
  });

  describe("changing the password", () => {
    const request = () => new Request("https://admin.test/api/v1/profile/password", {
      method: "POST",
      body: JSON.stringify({ current_password: "Old-passw0rd!", new_password: "New-passw0rd!1" }),
    });

    it("checks the current password without replacing the two-step session", async () => {
      signedIn({ level: "aal2" });
      passwordCheck.signInWithPassword.mockResolvedValue({ error: null });
      passwordCheck.signOut.mockResolvedValue({ error: null });
      auth.updateUser.mockResolvedValue({ error: null });
      expect((await changePassword(request())).status).toBe(200);
      expect(auth.signInWithPassword).not.toHaveBeenCalled();
      expect(passwordCheck.signOut).toHaveBeenCalledWith({ scope: "local" });
    });

    it("renews the session when no authenticator is set up", async () => {
      signedIn({ factors: [] });
      auth.updateUser.mockResolvedValue({ error: null });
      expect((await changePassword(request())).status).toBe(200);
      expect(auth.signInWithPassword).toHaveBeenCalledOnce();
    });

    it("asks for a new sign-in when the two-step session is too old", async () => {
      signedIn({ level: "aal2" });
      passwordCheck.signInWithPassword.mockResolvedValue({ error: null });
      auth.updateUser.mockResolvedValue({ error: { code: "reauthentication_needed", message: "Password update requires reauthentication" } });
      const response = await changePassword(request());
      expect(response.status).toBe(403);
      expect(((await response.json()) as { error: string }).error).toContain("sign in again");
    });

    it("keeps the password when the current one is wrong or the second step is missing", async () => {
      signedIn({ level: "aal2" });
      passwordCheck.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });
      expect((await changePassword(request())).status).toBe(403);
      signedIn();
      expect((await changePassword(request())).status).toBe(403);
      expect(auth.updateUser).not.toHaveBeenCalled();
    });
  });
});
