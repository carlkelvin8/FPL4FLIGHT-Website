import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/supabase/server";
import { SubscriptionRepository, type UpdateSubscriptionInput } from "@/features/subscriptions";

function getRepo(): SubscriptionRepository {
  return new SubscriptionRepository();
}

const PutSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["trialing", "active", "pending", "expired", "cancelled"]).optional(),
  plan: z.enum(["monthly", "six_months", "yearly", "lifetime"]).optional(),
  subscription_ends_at: z.string().nullable().optional(),
  trial_ends_at: z.string().nullable().optional(),
  amount: z.number().nullable().optional(),
});

function errorResponse(e: unknown): NextResponse {
  const message = e instanceof Error ? e.message : "Internal server error";
  const status = message === "Forbidden" ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET(req: Request) {
  try {
    await requireAdminUser();
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "50", 10) || 50));
    const result = await getRepo().list(page, pageSize);
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdminUser();
    const body: unknown = await req.json();
    const parsed = PutSchema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { error: issue ? `${issue.path.join(".")}: ${issue.message}` : "Invalid request body." },
        { status: 400 },
      );
    }

    const { id, ...input } = parsed.data;
    const sub = await getRepo().update(id, input as UpdateSubscriptionInput);
    return NextResponse.json({ data: sub }, { status: 200 });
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
