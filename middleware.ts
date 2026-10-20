import { NextRequest, NextResponse } from "next/server";

// Auth.js uses AUTH_URL for Google's callback, but its cookies belong to the
// host that serves sign-in. Reach that same host before creating any cookies.
export function middleware(request: NextRequest) {
  const authUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  if (!authUrl) return NextResponse.next();

  const canonical = new URL(authUrl);
  // Next's standalone server can normalize nextUrl to its listening hostname.
  const host = request.headers.get("host") ?? request.nextUrl.host;
  if (host === canonical.host) return NextResponse.next();

  canonical.pathname = request.nextUrl.pathname;
  canonical.search = request.nextUrl.search;
  const response = NextResponse.redirect(canonical, 307);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/login", "/signup", "/api/auth/:path*"],
};
