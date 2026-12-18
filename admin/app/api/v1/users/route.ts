import { NextResponse } from "next/server";
import { UserRepository, type UpdateUserInput } from "@/features/users";

function getRepo(): UserRepository {
  return new UserRepository();
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "50", 10) || 50));
    const role = searchParams.get("role") ?? "";
    const sort = searchParams.get("sort") ?? "full_name";
    const direction = searchParams.get("direction") ?? "asc";
    if (role && role !== "pilot" && role !== "admin") {
      return NextResponse.json({ error: "Invalid role filter." }, { status: 400 });
    }
    if (!["full_name", "role", "created_at"].includes(sort)) {
      return NextResponse.json({ error: "Invalid sort field." }, { status: 400 });
    }
    if (direction !== "asc" && direction !== "desc") {
      return NextResponse.json({ error: "Invalid sort direction." }, { status: 400 });
    }

    const result = await getRepo().list(page, pageSize, {
      search: searchParams.get("search") ?? "",
      ...(role ? { role: role as "pilot" | "admin" } : {}),
      sort: sort as "full_name" | "role" | "created_at",
      direction,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    if (typeof input.id !== "string") {
      return NextResponse.json({ error: "Missing required field: id (string)." }, { status: 400 });
    }

    const user = await getRepo().update(input.id, input as UpdateUserInput);
    return NextResponse.json({ data: user }, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Query parameter 'id' is required." }, { status: 400 });
    }

    await getRepo().delete(id);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
