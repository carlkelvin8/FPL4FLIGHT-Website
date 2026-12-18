import { NextResponse } from "next/server";

import { requireAdminUser } from "@/lib/supabase/server";
import { FormTemplateRepository } from "@/features/form-builder/repository";

function getRepo(): FormTemplateRepository {
  return new FormTemplateRepository();
}

function errorResponse(e: unknown): NextResponse {
  const message = e instanceof Error ? e.message : "Internal server error";
  const status = message === "Forbidden" ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Context) {
  try {
    await requireAdminUser();
    const { id } = await params;
    const template = await getRepo().getById(id);
    if (!template) {
      return NextResponse.json({ error: "Template not found." }, { status: 404 });
    }
    return NextResponse.json({ data: template }, { status: 200 });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: Context) {
  try {
    await requireAdminUser();
    const { id } = await params;
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const { action } = body as Record<string, unknown>;

    switch (action) {
      case "publish": {
        const template = await getRepo().publish(id);
        return NextResponse.json({ data: template }, { status: 200 });
      }
      case "deprecate": {
        const template = await getRepo().deprecate(id);
        return NextResponse.json({ data: template }, { status: 200 });
      }
      default:
        return NextResponse.json(
          { error: `Unknown action "${String(action)}". Supported: publish, deprecate.` },
          { status: 400 },
        );
    }
  } catch (e) {
    return errorResponse(e);
  }
}
