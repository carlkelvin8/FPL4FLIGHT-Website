import { NextResponse } from "next/server";
import { getListPaginated, removeRow } from "@/lib/supabase/admin-data";

function parsePagination(searchParams: URLSearchParams) {
  return {
    page: Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1),
    pageSize: Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "50", 10) || 50)),
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const { page, pageSize } = parsePagination(searchParams);
    const [channelsResult, messagesResult] = await Promise.all([
      getListPaginated("chat_channels", { order: "created_at", page, pageSize }),
      getListPaginated("community_messages", { order: "created_at", page, pageSize }),
    ]);
    return NextResponse.json({ channels: channelsResult, messages: messagesResult }, { status: 200 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Internal error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const table = searchParams.get("table");
    if (!id || !table) return NextResponse.json({ error: "id and table required" }, { status: 400 });
    if (table !== "chat_channels" && table !== "community_messages") {
      return NextResponse.json({ error: "invalid table" }, { status: 400 });
    }
    await removeRow(table, id);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Internal error" }, { status: 500 });
  }
}
