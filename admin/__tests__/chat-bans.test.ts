import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, failure: "", forbidden: false }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/server", () => ({
  requireAdminUser: () => (state.forbidden ? Promise.reject(new Error("Forbidden")) : Promise.resolve({ id: "admin" })),
  createSupabaseServiceClient: () => ({
    from: (table: string) => {
      let selection = "";
      let removing = false;
      let matches = (_row: Row) => true;
      const query = {
        select: (value: string) => { selection = value; return query; },
        delete: () => { removing = true; return query; },
        order: () => query,
        eq: (key: string, value: unknown) => { matches = (row) => row[key] === value; return query; },
        in: (key: string, values: unknown[]) => { matches = (row) => values.includes(row[key]); return query; },
        then: (resolve: (value: unknown) => unknown) => {
          // chat_bans references auth.users, so the API cannot embed profiles.
          const error = state.failure === table ? { message: "Database unavailable" }
            : table === "chat_bans" && selection.includes("profiles") ? { message: "Could not find a relationship" } : null;
          const rows = state.tables[table] ?? [];
          if (!error && removing) state.tables[table] = rows.filter((row) => !matches(row));
          return Promise.resolve({ data: error ? null : rows.filter(matches), error }).then(resolve);
        },
      };
      return query;
    },
  }),
}));

import { BannedUsers } from "@/app/(dashboard)/chat/banned-users";
import { unbanUser } from "@/features/chat-moderation/actions";
import { ChatModerationRepository } from "@/features/chat-moderation/repository";

const ban = { id: "ban-1", user_id: "pilot-1", reason: "Spam", banned_by: "admin", banned_at: "2026-12-01T00:00:00Z" };

describe("chat bans", () => {
  beforeEach(() => {
    state.tables = { chat_bans: [ban], profiles: [{ id: "pilot-1", full_name: "Ana Reyes" }] };
    state.failure = "";
    state.forbidden = false;
  });

  it("lists banned users with their names", async () => {
    await expect(new ChatModerationRepository().listBannedUsers()).resolves.toEqual([{ ...ban, user_name: "Ana Reyes" }]);
  });

  it("reports a failed lookup instead of an empty list", async () => {
    state.failure = "chat_bans";
    await expect(new ChatModerationRepository().listBannedUsers()).rejects.toThrow("Database unavailable");
  });

  it("removes the ban", async () => {
    await expect(unbanUser("pilot-1")).resolves.toEqual({ error: null, success: true });
    expect(state.tables.chat_bans).toEqual([]);
  });

  it("keeps the ban when the caller is not an admin", async () => {
    state.forbidden = true;
    await expect(unbanUser("pilot-1")).resolves.toMatchObject({ success: false });
    expect(state.tables.chat_bans).toEqual([ban]);
  });

  it("shows a labelled unban button for each banned user", () => {
    const html = renderToStaticMarkup(createElement(BannedUsers, { users: [{ ...ban, user_name: "Ana Reyes" }] }));
    expect(html).toContain('aria-label="Unban Ana Reyes"');
    expect(html).toContain("Spam");
  });

  it("distinguishes no bans from a failed load", () => {
    expect(renderToStaticMarkup(createElement(BannedUsers, { users: [] }))).toContain("No one is banned from chat.");
    expect(renderToStaticMarkup(createElement(BannedUsers, { users: null }))).toContain("Could not load banned users.");
  });
});
