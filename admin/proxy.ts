import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { needsSecondFactor } from "@/lib/security/mfa";

const STATIC_FILE_PATTERN = /\.(png|jpg|jpeg|svg|gif|webp|ico|css|js|woff2?|ttf|eot)$/;
const PUBLIC_PATHS = ["/home", "/legal/privacy", "/legal/terms"];

export async function proxy(request: NextRequest) {
  // Never bypass auth for API routes: /api/v1/users.png must not skip the admin check.
  if (!request.nextUrl.pathname.startsWith("/api/") && STATIC_FILE_PATTERN.test(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabasePublishableKey) {
    return NextResponse.json({ error: "Authentication service unavailable" }, { status: 503 });
  }

  const supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options?: Partial<ResponseCookie>;
        }>,
      ) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          if (options) {
            supabaseResponse.cookies.set(name, value, options);
          } else {
            supabaseResponse.cookies.set(name, value);
          }
        }
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  if (!user || await needsSecondFactor(supabase.auth, user)) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  if (user.app_metadata?.role !== "admin") {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (request.nextUrl.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const sourceHost = origin ? (() => {
      try {
        return new URL(origin).host;
      } catch {
        return null;
      }
    })() : (() => {
      if (!referer) return null;
      try {
        return new URL(referer).host;
      } catch {
        return null;
      }
    })();
    // Behind a reverse proxy, Next's URL may use an internal host or protocol.
    // Compare the browser-supplied origin with the incoming public Host instead.
    const requestHost = request.headers.get("host") ?? request.nextUrl.host;
    if (!sourceHost || sourceHost !== requestHost) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|login|api/auth).*)"],
};
