/**
 * Supabase server-side clients for use in Server Components, Route Handlers,
 * and Server Actions.
 *
 * Two clients are provided:
 *  - `createSupabaseServerClient`  — respects Row Level Security (anon key)
 *  - `createSupabaseServiceClient` — bypasses RLS (service role key, server-only)
 */

import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { cookies } from "next/headers";
import { needsSecondFactor } from "@/lib/security/mfa";

function envConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && key && !url.includes("<"));
}

function serviceEnvConfigured(): boolean {
  const key = process.env.SUPABASE_SECRET_KEY
    ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  return envConfigured() && !!(key && !key.includes("<"));
}

/**
 * Server client that reads/writes cookies for the authenticated session.
 * Use this in most Server Components and Route Handlers.
 * Throws if Supabase env vars are not configured.
 */
export function createSupabaseServerClient() {
  if (!envConfigured()) {
    throw new Error(
      "Supabase environment variables not configured. " +
      "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local",
    );
  }

  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    {
      cookies: {
        async getAll() {
          return (await cookieStore).getAll();
        },
        async setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: Partial<ResponseCookie>;
          }>,
        ) {
          try {
            const writableCookieStore = await cookieStore;
            cookiesToSet.forEach(({ name, value, options }) => {
              if (options) {
                writableCookieStore.set(name, value, options);
              } else {
                writableCookieStore.set(name, value);
              }
            });
          } catch {
            // Silent no-op in read-only Server Component context.
          }
        },
      },
    },
  );
}

/**
 * Service-role client that bypasses Row Level Security.
 * Never expose this to the browser — server-only use.
 * Throws if Supabase env vars are not configured.
 */
export function createSupabaseServiceClient() {
  if (!serviceEnvConfigured()) {
    throw new Error(
      "Supabase service environment variables not configured. " +
      "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY in .env.local",
    );
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

/** Authenticate and authorize an admin before any service-role operation. */
export async function requireAdminUser() {
  const supabase = createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.app_metadata?.role !== "admin") {
    throw new Error("Forbidden");
  }
  if (await needsSecondFactor(supabase.auth, user)) throw new Error("Forbidden");
  return user;
}

/** Check whether Supabase env vars are configured without throwing. */
export function supabaseConfigured(): boolean {
  return envConfigured();
}
