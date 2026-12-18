import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  serve: vi.fn<(handler: (req: Request) => Promise<Response>) => void>(),
  client: null as unknown,
}));

vi.mock("https://deno.land/std@0.224.0/http/server.ts", () => ({ serve: mocks.serve }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({ createClient: () => mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  requireAdminUser: () => Promise.resolve({ id: "admin" }),
  createSupabaseServiceClient: () => mocks.client,
}));

import { deleteUser } from "../features/users/actions";
import { DELETE } from "../app/api/v1/users/route";

// Non-literal path: the Deno entry point is outside this app's TypeScript project.
const FUNCTION_PATH = fileURLToPath(
  new URL("../../../supabase/functions/delete-account/index.ts", import.meta.url),
);

/** In-memory storage that lists one folder level at a time, like Supabase. */
function fakeSupabase(files: string[], options: { listError?: boolean; authError?: boolean; lostDeleteReply?: boolean } = {}) {
  const stored = new Set(files);
  const deletedUsers: string[] = [];
  const leases = new Map<string, string>();
  const client = {
    rpc: (name: string, args: { p_user_id: string; p_token: string }) => {
      const token = leases.get(args.p_user_id);
      if (name === "release_account_deletion") {
        if (token === args.p_token) leases.delete(args.p_user_id);
        return Promise.resolve({ data: null, error: null });
      }
      if (token && token !== args.p_token) return Promise.resolve({ data: false, error: null });
      leases.set(args.p_user_id, args.p_token);
      return Promise.resolve({ data: true, error: null });
    },
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: "aaaaaaaa-0000-4000-8000-000000000001" } }, error: null }),
      admin: {
        getUserById: (id: string) => Promise.resolve(deletedUsers.includes(id)
          ? { data: { user: null }, error: { status: 404, code: "user_not_found" } }
          : { data: { user: { id } }, error: null }),
        deleteUser: (id: string) => {
          if (options.authError) return Promise.resolve({ error: new Error("Auth unavailable") });
          if ([...stored].some((path) => !path.startsWith("account-deletion-staging/") && path.split("/")[1] === id)) {
            return Promise.resolve({ error: new Error("Account still owns files") });
          }
          deletedUsers.push(id);
          if (options.lostDeleteReply) return Promise.reject(new Error("Connection lost"));
          return Promise.resolve({ error: null });
        },
      },
    },
    storage: {
      from: (bucket: string) => ({
        list: (folder: string, { limit, offset }: { limit: number; offset: number }) => {
          if (options.listError) {
            return Promise.resolve({ data: null, error: new Error("storage unavailable") });
          }
          const prefix = `${bucket}/${folder}/`;
          const entries = new Map<string, string | null>();
          for (const file of stored) {
            if (!file.startsWith(prefix)) continue;
            const [name = "", ...rest] = file.slice(prefix.length).split("/");
            entries.set(name, rest.length > 0 ? null : file);
          }
          const data = [...entries].map(([name, id]) => ({ name, id }));
          return Promise.resolve({ data: data.slice(offset, offset + limit), error: null });
        },
        remove: (paths: string[]) => {
          for (const path of paths) stored.delete(`${bucket}/${path}`);
          return Promise.resolve({ data: [], error: null });
        },
        move: (source: string, target: string, { destinationBucket }: { destinationBucket: string }) => {
          const oldPath = `${bucket}/${source}`;
          const newPath = `${destinationBucket}/${target}`;
          if (!stored.has(oldPath) || stored.has(newPath)) {
            return Promise.resolve({ error: new Error("Unable to move file") });
          }
          stored.delete(oldPath);
          stored.add(newPath);
          return Promise.resolve({ error: null });
        },
      }),
    },
  };
  return { client, stored, deletedUsers };
}

async function deleteFromApp(): Promise<boolean> {
  await import(/* @vite-ignore */ FUNCTION_PATH);
  const handler = mocks.serve.mock.calls[0]?.[0];
  if (!handler) throw new Error("delete-account did not register a handler");
  const response = await handler(
    new Request("https://supabase.test", {
      method: "POST",
      headers: { Authorization: "Bearer token" },
    }),
  );
  return response.ok;
}

const USER_ID = "aaaaaaaa-0000-4000-8000-000000000001";

describe.each([
  { source: "mobile app", run: deleteFromApp },
  { source: "admin site", run: async () => (await deleteUser(USER_ID)).success },
  { source: "admin API", run: async () =>
    (await DELETE(new Request(`https://admin.test/api/v1/users?id=${USER_ID}`, { method: "DELETE" }))).ok },
])("account deletion from the $source", ({ run }) => {
  beforeEach(() => {
    vi.resetModules();
    mocks.serve.mockReset();
    vi.stubGlobal("Deno", { env: { get: () => "configured" } });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("removes all of the user's files and nobody else's", async () => {
    const supabase = fakeSupabase([
      `avatars/${USER_ID}/photo.jpg`,
      `form-signatures/${USER_ID}/form-1/pilot.png`,
      "chat-media/u2/other.jpg",
      ...Array.from({ length: 1_001 }, (_, index) => `chat-media/${USER_ID}/${index}.jpg`),
    ]);
    mocks.client = supabase.client;

    expect(await run()).toBe(true);
    expect([...supabase.stored]).toEqual(["chat-media/u2/other.jpg"]);
    expect(supabase.deletedUsers).toEqual([USER_ID]);
  });

  it("keeps the account when files cannot be removed, so deletion can be retried", async () => {
    const supabase = fakeSupabase([], { listError: true });
    mocks.client = supabase.client;

    expect(await run()).toBe(false);
    expect(supabase.deletedUsers).toEqual([]);
  });

  it("restores the original files when Auth rejects deletion", async () => {
    const files = [`avatars/${USER_ID}/photo.jpg`, `form-signatures/${USER_ID}/form-1/pilot.png`];
    const supabase = fakeSupabase(files, { authError: true });
    mocks.client = supabase.client;
    expect(await run()).toBe(false);
    expect(new Set(supabase.stored)).toEqual(new Set(files));
    expect(supabase.deletedUsers).toEqual([]);
  });

  it("resumes interrupted staging and purges the backup if Auth deleted the user before the reply was lost", async () => {
    const file = `account-deletion-staging/${USER_ID}/form-signatures/form-1/pilot.png`;
    const supabase = fakeSupabase([file], { lostDeleteReply: true });
    mocks.client = supabase.client;
    expect(await run()).toBe(true);
    expect([...supabase.stored]).toEqual([]);
    expect(supabase.deletedUsers).toEqual([USER_ID]);
  });
});

it("refuses to delete files for anything that is not a user id", async () => {
  const supabase = fakeSupabase(["avatars/shared/logo.png"]);
  mocks.client = supabase.client;

  expect((await deleteUser("shared")).success).toBe(false);
  expect([...supabase.stored]).toEqual(["avatars/shared/logo.png"]);
});
