import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: () => Promise.resolve({ data: { user: null } }) } }),
}));

import { proxy } from "@/proxy";

const redirectFor = async (path: string) =>
  (await proxy(new NextRequest(`https://admin.test${path}`))).headers.get("location");

describe("pages for signed-out visitors", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  });

  it.each(["/home", "/legal/privacy", "/legal/terms"])("opens %s without signing in", async (path) => {
    expect(await redirectFor(path)).toBeNull();
  });

  it.each(["/", "/users", "/legal/other", "/legal/privacy/edit"])("still protects %s", async (path) => {
    expect(await redirectFor(path)).toContain("/login");
  });
});
