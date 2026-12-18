import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  createSupabaseServiceClient,
  requireAdminUser,
} from "@/lib/supabase/server";

const MAX_PUSH_USERS_PER_INVOCATION = 500;
const DATABASE_BATCH_SIZE = 500;
const DATABASE_PAGE_SIZE = 1_000;

type PageResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += DATABASE_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + DATABASE_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < DATABASE_PAGE_SIZE) return rows;
  }
}

export async function GET() {
  try {
    await requireAdminUser();
    const supabase = createSupabaseServiceClient();

    const tokens = await fetchAllRows<{
      user_id: string;
      token: string;
      platform: string | null;
      last_seen: string | null;
    }>((from, to) =>
      supabase
        .from("device_tokens")
        .select("user_id, token, platform, last_seen")
        .order("token")
        .range(from, to),
    );

    const { count: totalUsers, error: countError } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true });
    if (countError) throw countError;

    const tokenUsers = tokens;
    let audience: Array<{
      user_id: string;
      full_name: string | null;
      platform: string | null;
      updated_at: string | null;
    }> = [];

    if (tokenUsers.length > 0) {
      const devicesByUser = new Map<
        string,
        { platforms: Set<string>; updated_at: string | null }
      >();
      tokenUsers.forEach((token) => {
        const current = devicesByUser.get(token.user_id) ?? {
          platforms: new Set<string>(),
          updated_at: null,
        };
        if (token.platform) current.platforms.add(token.platform);
        if (token.last_seen && (!current.updated_at || token.last_seen > current.updated_at)) {
          current.updated_at = token.last_seen;
        }
        devicesByUser.set(token.user_id, current);
      });
      const ids = [...devicesByUser.keys()];
      const profiles: Array<{ id: string; full_name: string | null }> = [];
      for (const idBatch of chunk(ids, DATABASE_BATCH_SIZE)) {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", idBatch);
        if (error) throw error;
        profiles.push(...(data ?? []));
      }

      const nameById = new Map(profiles.map((profile) => [profile.id, profile.full_name]));
      audience = ids.map((userId) => ({
        user_id: userId,
        full_name: nameById.get(userId) ?? null,
        platform: [...(devicesByUser.get(userId)?.platforms ?? [])].sort().join(", ") || null,
        updated_at: devicesByUser.get(userId)?.updated_at ?? null,
      }));
    }

    return NextResponse.json(
      {
        data: audience,
        tokenCount: tokenUsers.length,
        totalUsers: totalUsers ?? 0,
      },
      { status: 200 },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    await requireAdminUser();
    const body: unknown = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const notificationBody = typeof input.body === "string" ? input.body.trim() : "";
    const type =
      typeof input.type === "string" && input.type.trim() ? input.type.trim() : "broadcast";
    const target = input.target === "selected" ? "selected" : "all";
    const userIds = Array.isArray(input.userIds)
      ? [
          ...new Set(
            input.userIds
              .filter((id): id is string => typeof id === "string")
              .map((id) => id.trim())
              .filter(Boolean),
          ),
        ]
      : [];
    const channelId =
      typeof input.channelId === "string" && input.channelId.trim()
        ? input.channelId.trim()
        : "default";

    if (!title) return NextResponse.json({ error: "Title is required." }, { status: 400 });
    if (!notificationBody)
      return NextResponse.json({ error: "Message body is required." }, { status: 400 });
    if (title.length > 100)
      return NextResponse.json(
        { error: "Title must be 100 characters or fewer." },
        { status: 400 },
      );
    if (notificationBody.length > 1000)
      return NextResponse.json(
        { error: "Message body must be 1000 characters or fewer." },
        { status: 400 },
      );
    if (target === "selected" && userIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one user when targeting specific users." },
        { status: 400 },
      );
    }

    const supabase = createSupabaseServiceClient();

    // Users with push tokens (Expo devices).
    const tokens = await fetchAllRows<{ user_id: string; token: string }>((from, to) =>
      supabase.from("device_tokens").select("user_id, token").order("token").range(from, to),
    );

    const tokenUserIds = [...new Set(tokens.map((token) => token.user_id))];
    const selectedUserIds = new Set(userIds);
    const pushUserIds =
      target === "all" ? tokenUserIds : tokenUserIds.filter((id) => selectedUserIds.has(id));

    // Recipients of the in-app notification.
    let appUserIds: string[];
    if (target === "all") {
      const profiles = await fetchAllRows<{ id: string }>((from, to) =>
        supabase.from("profiles").select("id").order("id").range(from, to),
      );
      appUserIds = profiles.map((profile) => profile.id);
    } else {
      appUserIds = [...new Set(userIds)];
    }

    // Record an in-app notification per recipient.
    const rows = appUserIds.map((user_id) => ({
      user_id,
      type,
      title,
      body: notificationBody,
      delivered: false,
    }));

    const insertedRows: Array<{ id: string; user_id: string }> = [];
    let insertError: string | null = null;
    for (const rowBatch of chunk(rows, DATABASE_BATCH_SIZE)) {
      const { data: inserted, error } = await supabase
        .from("notifications")
        .insert(rowBatch)
        .select("id, user_id");
      if (error) {
        insertError = error.message;
        break;
      }
      insertedRows.push(...(inserted ?? []));
    }

    if (insertError) {
      // Roll back only rows created by this request if a later batch fails.
      for (const idBatch of chunk(
        insertedRows.map((row) => row.id),
        DATABASE_BATCH_SIZE,
      )) {
        await supabase.from("notifications").delete().in("id", idBatch);
      }
      return NextResponse.json(
        { error: `Failed to record notifications: ${insertError}` },
        { status: 500 },
      );
    }

    // Send device push via the send-push edge function.
    let pushResult: unknown = null;
    let pushSent = 0;
    let pushFailed = 0;
    let deliveredUserIds: string[] = [];
    if (pushUserIds.length > 0) {
      const userClient = createSupabaseServerClient();
      const acceptedUserIds = new Set<string>();
      const batchResults: unknown[] = [];
      const failedBatches: number[] = [];
      const userBatches = chunk(pushUserIds, MAX_PUSH_USERS_PER_INVOCATION);

      for (const [batchIndex, userBatch] of userBatches.entries()) {
        try {
          const { data, error } = await userClient.functions.invoke("send-push", {
            body: {
              userIds: userBatch,
              title,
              body: notificationBody,
              channelId,
              data: { type },
            },
          });
          if (error) throw error;
          batchResults.push(data);

          if (data && typeof data === "object") {
            const result = data as {
              sent?: unknown;
              failed?: unknown;
              acceptedUserIds?: unknown;
              deliveredUserIds?: unknown;
            };
            if (typeof result.sent === "number") pushSent += result.sent;
            if (typeof result.failed === "number") pushFailed += result.failed;
            const ids = Array.isArray(result.acceptedUserIds)
              ? result.acceptedUserIds
              : result.deliveredUserIds;
            if (Array.isArray(ids)) {
              ids.forEach((id) => {
                if (typeof id === "string") acceptedUserIds.add(id);
              });
            }
          }
        } catch {
          failedBatches.push(batchIndex + 1);
        }
      }

      deliveredUserIds = [...acceptedUserIds];
      const problems: string[] = [];
      if (failedBatches.length === userBatches.length) {
        problems.push("Push service unavailable.");
      } else if (failedBatches.length > 0) {
        problems.push(`${failedBatches.length} of ${userBatches.length} push batches failed.`);
      }
      if (pushFailed > 0) {
        problems.push(`${pushFailed} device(s) rejected by the push provider.`);
      }
      pushResult = {
        batches: batchResults,
        failedBatches,
        ...(problems.length > 0
          ? { error: `${problems.join(" ")} In-app notifications were still delivered.` }
          : {}),
      };
    }

    // Mark delivered for recipients that received a device push.
    if (pushSent > 0 && insertedRows.length > 0) {
      const pushUserSet = new Set(deliveredUserIds);
      const deliveredIds = insertedRows.filter((r) => pushUserSet.has(r.user_id)).map((r) => r.id);
      for (const idBatch of chunk(deliveredIds, DATABASE_BATCH_SIZE)) {
        await supabase.from("notifications").update({ delivered: true }).in("id", idBatch);
      }
    }

    return NextResponse.json(
      {
        data: {
          targeted: appUserIds.length,
          pushTargeted: pushUserIds.length,
          pushSent,
          appNotifications: insertedRows.length,
          pushResult,
        },
      },
      { status: 200 },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal error" },
      { status: 500 },
    );
  }
}
