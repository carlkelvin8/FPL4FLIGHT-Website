import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { validatePasswordComplexity } from "@pilotforms/shared";
import { hasVerifiedFactor } from "@/lib/security/mfa";
import { createSupabaseServerClient, requireAdminUser } from "@/lib/supabase/server";

/** Check a password without touching the signed-in session. */
async function passwordIsCorrect(email: string, password: string): Promise<boolean> {
  const { auth } = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { error } = await auth.signInWithPassword({ email, password });
  if (error) return false;
  await auth.signOut({ scope: "local" });
  return true;
}

export async function POST(req: Request) {
  try {
    const user = await requireAdminUser();
    const supabase = createSupabaseServerClient();

    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const input = body as Record<string, string>;
    const currentPassword = input.current_password;
    const newPassword = input.new_password;

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Current password and new password are required." }, { status: 400 });
    }

    const passwordError = validatePasswordComplexity(newPassword);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    // Supabase only changes a password in a session started within 24 hours, so
    // signing in again here renews it. With two-step verification that would
    // discard the completed second step, so check the password separately.
    const correct = hasVerifiedFactor(user)
      ? await passwordIsCorrect(user.email!, currentPassword)
      : !(await supabase.auth.signInWithPassword({ email: user.email!, password: currentPassword })).error;

    if (!correct) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError?.code === "reauthentication_needed") {
      return NextResponse.json({ error: "Please sign out, sign in again, and then change your password." }, { status: 403 });
    }

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
