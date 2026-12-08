import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAllowedAdminEmail } from "@/lib/auth/admin-access";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const isAdminPage =
    request.nextUrl.pathname.startsWith("/admin") &&
    request.nextUrl.pathname !== "/admin/login";
  const isAdminApi = request.nextUrl.pathname.startsWith("/api/admin");

  let user = null;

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
  } catch (err) {
    // Fail closed: if Supabase can't be reached, treat as unauthenticated
    // rather than letting admin routes through unchecked.
    console.error("Middleware session check failed:", err);
  }

  if (!user && isAdminPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    // Return to the requested page after signing in (validated on the login page).
    url.search = request.nextUrl.pathname === "/admin" ? "" : `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }

  if (!user && isAdminApi) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
