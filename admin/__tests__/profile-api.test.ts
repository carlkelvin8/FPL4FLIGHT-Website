import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdminUser: vi.fn(),
  updateProfile: vi.fn(),
  updateAuth: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  requireAdminUser: mocks.requireAdminUser,
  createSupabaseServerClient: () => ({ auth: { updateUser: mocks.updateAuth } }),
  createSupabaseServiceClient: vi.fn(),
}));
vi.mock("@/features/users/repository", () => ({
  UserRepository: class { update = mocks.updateProfile; },
}));

import { PUT } from "@/app/api/v1/profile/route";

const user = { id: "admin-id", email: "admin@example.com" };
function request(body: unknown) {
  return new Request("http://localhost/api/v1/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("admin profile updates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminUser.mockResolvedValue(user);
    mocks.updateProfile.mockResolvedValue({ full_name: "Updated Admin", avatar_url: null });
    mocks.updateAuth.mockResolvedValue({ data: { user: { ...user, new_email: "new@example.com" } }, error: null });
  });

  it("returns saved values and always updates the authenticated admin", async () => {
    const response = await PUT(request({ id: "another-user", full_name: " Updated Admin ", email: user.email }));
    expect(response.status).toBe(200);
    expect(mocks.updateProfile).toHaveBeenCalledWith(user.id, { full_name: "Updated Admin" });
    expect(mocks.updateAuth).not.toHaveBeenCalled();
    expect((await response.json()).data).toMatchObject({ id: user.id, full_name: "Updated Admin", email: user.email });
  });

  it("keeps the current email visible until a requested email is confirmed", async () => {
    const response = await PUT(request({ full_name: "Updated Admin", email: "new@example.com" }));
    expect(mocks.updateAuth).toHaveBeenCalledWith({ email: "new@example.com" });
    expect((await response.json()).data).toMatchObject({ email: user.email, pending_email: "new@example.com" });
  });

  it("returns the new email immediately when confirmation is not required", async () => {
    mocks.updateAuth.mockResolvedValue({ data: { user: { ...user, email: "new@example.com" } }, error: null });
    const response = await PUT(request({ full_name: "Updated Admin", email: "new@example.com" }));
    expect((await response.json()).data).toMatchObject({ email: "new@example.com", pending_email: null });
  });

  it("does not resend a pending email change when saving the name again", async () => {
    mocks.requireAdminUser.mockResolvedValue({ ...user, new_email: "new@example.com" });
    const response = await PUT(request({ full_name: "Updated Admin", email: "new@example.com" }));
    expect(response.status).toBe(200);
    expect(mocks.updateAuth).not.toHaveBeenCalled();
  });

  it("returns saved name alongside an email error so the UI can reconcile partial success", async () => {
    mocks.updateAuth.mockResolvedValue({ data: { user: null }, error: { message: "Email already in use" } });
    const response = await PUT(request({ full_name: "Updated Admin", email: "new@example.com" }));
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error).toContain("Email already in use");
    expect(body.data).toMatchObject({ full_name: "Updated Admin", email: user.email });
  });

  it.each([
    { full_name: " ", email: user.email },
    { full_name: "Admin", email: "invalid" },
    null,
  ])("rejects invalid input before saving: %j", async (input) => {
    expect((await PUT(request(input))).status).toBe(400);
    expect(mocks.updateProfile).not.toHaveBeenCalled();
    expect(mocks.updateAuth).not.toHaveBeenCalled();
  });

  it("rejects unauthorized updates", async () => {
    mocks.requireAdminUser.mockRejectedValue(new Error("Forbidden"));
    expect((await PUT(request({ full_name: "Admin", email: user.email }))).status).toBe(403);
    expect(mocks.updateProfile).not.toHaveBeenCalled();
  });
});
