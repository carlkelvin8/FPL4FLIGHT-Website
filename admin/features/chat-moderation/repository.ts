import { createSupabaseServiceClient } from "@/lib/supabase/server";

export interface ChatMessageRow {
  id: string;
  user_id: string;
  user_name?: string;
  content: string;
  channel_id: string;
  message_type: string;
  is_pinned: boolean;
  created_at: string;
}

export interface ChatChannelRow {
  id: string;
  name: string;
  description: string;
  icon: string;
  created_at: string;
}

export interface BannedUserRow {
  id: string;
  user_id: string;
  user_name?: string;
  reason: string;
  banned_by: string;
  banned_at: string;
}

export interface ChatMessagePage {
  data: ChatMessageRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export class ChatModerationRepository {
  // Moderation runs on the server after the admin page/action has checked the
  // user's role. The session client's RLS policies hide messages from admins.
  private supabase = createSupabaseServiceClient();

  /** List a filtered, server-paginated set of messages. */
  async listMessages(options: {
    page?: number;
    pageSize?: number;
    search?: string;
    channelId?: string;
    messageType?: string;
  } = {}): Promise<ChatMessagePage> {
    const page = Math.max(1, options.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 10));
    const search = options.search?.trim().slice(0, 100).replace(/[(),*%]/g, " ") ?? "";
    let matchingUserIds: string[] = [];

    if (search) {
      const { data: profiles, error: profileSearchError } = await this.supabase
        .from("profiles")
        .select("id")
        .ilike("full_name", `%${search}%`)
        .limit(1000);
      if (profileSearchError) throw new Error(profileSearchError.message);
      matchingUserIds = (profiles ?? []).map((profile) => profile.id);
    }

    let countQuery = this.supabase
      .from("community_messages")
      .select("id", { count: "exact", head: true });
    let query = this.supabase.from("community_messages").select("*");

    if (options.channelId) {
      if (options.channelId === "general") {
        countQuery = countQuery.or("channel_id.eq.general,channel_id.is.null");
        query = query.or("channel_id.eq.general,channel_id.is.null");
      } else {
        countQuery = countQuery.eq("channel_id", options.channelId);
        query = query.eq("channel_id", options.channelId);
      }
    }
    if (options.messageType) {
      countQuery = countQuery.eq("message_type", options.messageType);
      query = query.eq("message_type", options.messageType);
    }
    if (search) {
      const filters = [`content.ilike.*${search}*`];
      if (matchingUserIds.length) filters.push(`user_id.in.(${matchingUserIds.join(",")})`);
      const expression = filters.join(",");
      countQuery = countQuery.or(expression);
      query = query.or(expression);
    }

    const [{ count, error: countError }, { data, error }] = await Promise.all([
      countQuery,
      query.order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1),
    ]);
    if (countError) throw new Error(countError.message);
    if (error) throw new Error(error.message);

    const userIds = [...new Set((data ?? []).map((row) => row.user_id))];
    const { data: profiles, error: profilesError } = userIds.length
      ? await this.supabase.from("profiles").select("id, full_name").in("id", userIds)
      : { data: [], error: null };
    if (profilesError) throw new Error(profilesError.message);
    const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));

    const total = count ?? 0;
    return {
      data: (data ?? []).map((row) => ({
        id: row.id,
        user_id: row.user_id,
        user_name: names.get(row.user_id) ?? undefined,
        content: row.content,
        channel_id: row.channel_id ?? "general",
        message_type: row.message_type ?? "text",
        is_pinned: row.is_pinned ?? false,
        created_at: row.created_at,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /** List all channels */
  async listChannels(): Promise<ChatChannelRow[]> {
    const { data, error } = await this.supabase
      .from("chat_channels")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return data ?? [];
  }

  /** Delete a message */
  async deleteMessage(id: string): Promise<void> {
    const { error } = await this.supabase
      .from("community_messages")
      .delete()
      .eq("id", id);

    if (error) throw new Error(error.message);
  }

  /** Bulk delete messages */
  async deleteMessages(ids: string[]): Promise<number> {
    const { error } = await this.supabase
      .from("community_messages")
      .delete()
      .in("id", ids);

    if (error) throw new Error(error.message);
    return ids.length;
  }

  /** Toggle pin status */
  async togglePin(id: string): Promise<boolean> {
    const { data } = await this.supabase
      .from("community_messages")
      .select("is_pinned")
      .eq("id", id)
      .single();

    const newPinned = !(data?.is_pinned ?? false);
    const { error } = await this.supabase
      .from("community_messages")
      .update({ is_pinned: newPinned })
      .eq("id", id);

    if (error) throw new Error(error.message);
    return newPinned;
  }

  /** List banned users */
  async listBannedUsers(): Promise<BannedUserRow[]> {
    const { data, error } = await this.supabase
      .from("chat_bans")
      .select("*")
      .order("banned_at", { ascending: false });

    if (error) throw new Error(error.message);
    const bans = data ?? [];

    // chat_bans references auth.users, so names need their own query.
    const { data: profiles, error: profilesError } = bans.length
      ? await this.supabase.from("profiles").select("id, full_name").in("id", bans.map((row) => row.user_id))
      : { data: [], error: null };
    if (profilesError) throw new Error(profilesError.message);
    const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));

    return bans.map((row) => ({
      id: row.id,
      user_id: row.user_id,
      user_name: names.get(row.user_id) ?? undefined,
      reason: row.reason ?? "",
      banned_by: row.banned_by ?? "",
      banned_at: row.banned_at,
    }));
  }

  /** Ban a user from chat */
  async banUser(userId: string, reason: string, bannedBy: string): Promise<void> {
    const { error } = await this.supabase
      .from("chat_bans")
      .upsert({ user_id: userId, reason, banned_by: bannedBy, banned_at: new Date().toISOString() }, { onConflict: "user_id" });

    if (error) throw new Error(error.message);
  }

  /** Unban a user */
  async unbanUser(userId: string): Promise<void> {
    const { error } = await this.supabase
      .from("chat_bans")
      .delete()
      .eq("user_id", userId);

    if (error) throw new Error(error.message);
  }

  /** Get message stats */
  async getStats(): Promise<{ total: number; today: number; pinned: number; channels: number }> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [totalRes, todayRes, pinnedRes, channelsRes] = await Promise.all([
      this.supabase.from("community_messages").select("id", { count: "exact", head: true }),
      this.supabase.from("community_messages").select("id", { count: "exact", head: true }).gte("created_at", todayStart.toISOString()),
      this.supabase.from("community_messages").select("id", { count: "exact", head: true }).eq("is_pinned", true),
      this.supabase.from("chat_channels").select("id", { count: "exact", head: true }),
    ]);

    return {
      total: totalRes.count ?? 0,
      today: todayRes.count ?? 0,
      pinned: pinnedRes.count ?? 0,
      channels: channelsRes.count ?? 0,
    };
  }
}
