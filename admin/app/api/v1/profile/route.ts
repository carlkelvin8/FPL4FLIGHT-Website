import { NextResponse } from "next/server";
import { z } from "zod";
import { UserRepository } from "@/features/users/repository";

import { createSupabaseServerClient, createSupabaseServiceClient, requireAdminUser } from "@/lib/supabase/server";

export async function GET() {
  try {
    const user = await requireAdminUser();
    const { data: profile, error } = await createSupabaseServiceClient()
      .from("profiles")
      .select("id, full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;
    return NextResponse.json({
      data: {
        id: user.id,
        email: user.email ?? "",
        pending_email: user.new_email || null,
        full_name: profile?.full_name
          ?? (user.user_metadata?.full_name as string | undefined)
          ?? "",
        avatar_url: profile?.avatar_url
          ?? (user.user_metadata?.avatar_url as string | undefined)
          ?? null,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}

const profileInput = z.object({
  full_name: z.string().trim().min(1, "Full name is required.").max(200),
  email: z.string().trim().email("Enter a valid email address."),
});

export async function PUT(req: Request) {
  try {
    const user = await requireAdminUser();
    const body = await req.json().catch(() => null);
    const parsed = profileInput.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid profile information." }, { status: 400 });
    }

    const profile = await new UserRepository().update(user.id, { full_name: parsed.data.full_name });
    const data = {
      id: user.id,
      full_name: profile.full_name,
      avatar_url: profile.avatar_url,
      email: user.email ?? "",
      pending_email: user.new_email || null,
    };

    if (parsed.data.email !== user.email && parsed.data.email !== user.new_email) {
      // Use the signed-in session so Supabase keeps its email confirmation requirements.
      const { data: authData, error } = await createSupabaseServerClient().auth.updateUser({
        email: parsed.data.email,
      });
      if (error || !authData.user) {
        return NextResponse.json({
          data,
          error: `Name saved, but email could not be updated: ${error?.message ?? "Please try again."}`,
        }, { status: 400 });
      }
      data.email = authData.user.email ?? data.email;
      data.pending_email = authData.user.new_email || null;
    }

    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
