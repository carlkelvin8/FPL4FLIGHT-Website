import { NextResponse } from "next/server";

import { requireAdminUser } from "@/lib/supabase/server";
import { FormTemplateRepository, type CreateTemplateInput, type UpdateTemplateInput } from "@/features/form-builder/repository";

function getRepo(): FormTemplateRepository {
  return new FormTemplateRepository();
}

function errorResponse(e: unknown): NextResponse {
  const message = e instanceof Error ? e.message : "Internal server error";
  const status = message === "Forbidden" ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    await requireAdminUser();
    const templates = await getRepo().list();
    return NextResponse.json({ data: templates }, { status: 200 });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const adminUser = await requireAdminUser();
    const body: unknown = await req.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    if (typeof input.slug !== "string" || typeof input.name !== "string" || typeof input.schema !== "object") {
      return NextResponse.json(
        { error: "Missing required fields: slug (string), name (string), schema (object)." },
        { status: 400 },
      );
    }

    const template = await getRepo().create({ ...input, createdBy: adminUser.id } as unknown as CreateTemplateInput);
    return NextResponse.json({ data: template }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdminUser();
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    if (typeof input.id !== "string") {
      return NextResponse.json({ error: "Missing required field: id (string)." }, { status: 400 });
    }

    const template = await getRepo().update(input.id, input as unknown as UpdateTemplateInput);
    return NextResponse.json({ data: template }, { status: 200 });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdminUser();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Query parameter 'id' is required." }, { status: 400 });
    }

    await getRepo().delete(id);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    return errorResponse(e);
  }
}
