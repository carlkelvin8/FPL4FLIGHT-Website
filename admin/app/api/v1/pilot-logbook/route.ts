import { NextResponse } from "next/server";
import { getListPaginated, getById, removeRow } from "@/lib/supabase/admin-data";

function parsePagination(searchParams: URLSearchParams) {
  return {
    page: Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1),
    pageSize: Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "50", 10) || 50)),
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (id) {
      const record = await getById("pilot_logbook", id);
      return NextResponse.json(record ?? { error: "Not found" }, { status: record ? 200 : 404 });
    }
    const { page, pageSize } = parsePagination(searchParams);
    const requestedSort = searchParams.get("sort") ?? "created_at";
    const allowedSort = new Set(["user_id", "date", "total_hours", "landings", "created_at"]);
    if (!allowedSort.has(requestedSort)) {
      return NextResponse.json({ error: "Invalid sort field." }, { status: 400 });
    }
    const direction = searchParams.get("direction") === "asc" ? "asc" : "desc";
    const result = await getListPaginated("pilot_logbook", {
      select: "*,profiles(full_name)",
      order: requestedSort === "user_id" ? "profiles(full_name)" : requestedSort,
      direction,
      page,
      pageSize,
      search: searchParams.get("search") ?? "",
      searchColumns: ["route", "departure", "arrival", "aircraft_id", "aircraft_type"],
      searchProfileName: true,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Internal error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    await removeRow("pilot_logbook", id);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Internal error" }, { status: 500 });
  }
}
