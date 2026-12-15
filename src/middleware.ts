import { NextResponse, type NextRequest } from "next/server";

/**
 * Fast, optimistic check: send visitors without a session cookie to the login
 * page. The real permission checks happen on the server for every page and
 * action (src/lib/auth/guards.ts), so this is a convenience, not security.
 */
export function middleware(req: NextRequest) {
  if (!req.cookies.has("tb_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/checkout/:path*"] };
