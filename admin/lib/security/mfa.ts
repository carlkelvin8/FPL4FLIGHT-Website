import type { SupabaseClient, User } from "@supabase/supabase-js";

export function hasVerifiedFactor(user: User): boolean {
  return user.factors?.some((factor) => factor.status === "verified") ?? false;
}

/**
 * True until an account with an authenticator has completed its second step.
 * Pass the user from `auth.getUser()`: that call verifies the session token whose
 * assurance level is read here, and the factors in the cookie are not trusted.
 */
export async function needsSecondFactor(auth: SupabaseClient["auth"], user: User): Promise<boolean> {
  if (!hasVerifiedFactor(user)) return false;
  const { data } = await auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.currentLevel !== "aal2";
}
