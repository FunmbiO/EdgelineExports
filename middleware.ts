import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isAllowedAdminEmail } from "@/lib/auth/admin-access";
import { CONTEXT_HEADERS } from "@/lib/auth/request-context";
import { sessionClaims } from "@/lib/auth/session-claims";

/** Dashboard pages a signed-out visitor may open. */
const PUBLIC_ADMIN_PAGES = new Set(["/admin/login", "/admin/forgot-password", "/admin/reset-password"]);

/** Remembers which session this browser was already alerted about. */
const ALERTED_COOKIE = "edgeline-alerted-session";

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  const isAdminPage = pathname.startsWith("/admin") && !PUBLIC_ADMIN_PAGES.has(pathname);
  const isAdminApi = pathname.startsWith("/api/admin");

  let user = null;
  let accessToken: string | null = null;

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
          },
        },
      },
    );

    const {
      data: { user: sessionUser },
    } = await supabase.auth.getUser();
    user = sessionUser && isAllowedAdminEmail(sessionUser.email) ? sessionUser : null;
    if (user && isAdminPage) {
      // getUser() above has validated the session; this only reads its claims.
      accessToken = (await supabase.auth.getSession()).data.session?.access_token ?? null;
    }
  } catch (err) {
    // Fail closed: if Supabase can't be reached, treat as unauthenticated
    // rather than letting admin routes through unchecked.
    console.error("Middleware session check failed:", err);
  }

  if (!user && isAdminPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    // Return to the requested page after signing in (validated on the login page).
    url.search = pathname === "/admin" ? "" : `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }

  if (!user && isAdminApi) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // New sign-in alert: the first time a password sign-in's session opens the
  // dashboard. Sessions started from a reset link get the "password changed"
  // email instead. The API route records each session so it alerts once.
  if (user && isAdminPage && accessToken && !request.headers.has("next-router-prefetch")) {
    const { sessionId, methods } = sessionClaims(accessToken);
    const viaPassword = methods.length === 0 || methods.includes("password");
    if (sessionId && viaPassword && request.cookies.get(ALERTED_COOKIE)?.value !== sessionId) {
      response.cookies.set(ALERTED_COOKIE, sessionId, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      const headers = new Headers({
        cookie: request.cookies
          .getAll()
          .map(({ name, value }) => `${name}=${value}`)
          .join("; "),
      });
      for (const name of CONTEXT_HEADERS) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }
      event.waitUntil(
        fetch(new URL("/api/admin/security/sign-in-alert", request.url), { method: "POST", headers }).catch((err) =>
          console.error("Sign-in alert trigger failed:", err),
        ),
      );
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
