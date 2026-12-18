import { NextResponse } from "next/server";
import { ChatModerationRepository } from "@/features/chat-moderation";
import { requireAdminUser } from "@/lib/supabase/server";

const ALLOWED_TYPES = new Set(["text", "image", "voice", "location"]);

export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(searchParams.get("pageSize") ?? "10", 10) || 10));
    const messageType = searchParams.get("type") ?? "";
    if (messageType && !ALLOWED_TYPES.has(messageType)) {
      return NextResponse.json({ error: "Invalid message type." }, { status: 400 });
    }

    const result = await new ChatModerationRepository().listMessages({
      page,
      pageSize,
      search: searchParams.get("search") ?? "",
      channelId: searchParams.get("channel") ?? "",
      messageType,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
