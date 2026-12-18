"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasVerifiedFactor } from "@/lib/security/mfa";

const SignInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export type SignInState = {
  error: string | null;
  success: boolean;
  /** The password was accepted and an authenticator code is needed next. */
  codeRequired?: boolean;
};

export async function signIn(
  _prevState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = SignInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "Invalid input", success: false };
  }

  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: "Invalid email or password.", success: false };
  }

  if (data.user.app_metadata?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "Access denied. Admin privileges required.", success: false };
  }

  if (hasVerifiedFactor(data.user)) {
    return { error: null, success: false, codeRequired: true };
  }

  revalidatePath("/", "layout");
  return { error: null, success: true };
}

/** Second sign-in step, for accounts with an authenticator app. */
export async function verifySignInCode(input: string): Promise<SignInState> {
  const code = String(input).replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) {
    return { error: "Enter the 6-digit code from your authenticator app.", success: false };
  }

  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user?.app_metadata?.role !== "admin") {
    return { error: "Your sign-in has expired. Enter your password again.", success: false };
  }

  for (const factor of user.factors ?? []) {
    if (factor.status !== "verified" || factor.factor_type !== "totp") continue;
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (!error) {
      revalidatePath("/", "layout");
      return { error: null, success: true };
    }
    if (error.status === 429) {
      return { error: "Too many attempts. Wait a few minutes and try again.", success: false };
    }
  }
  return { error: "That code is incorrect or has expired. Try the current code.", success: false };
}

export async function signOut(): Promise<void> {
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  const supabase = createSupabaseServerClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
}
