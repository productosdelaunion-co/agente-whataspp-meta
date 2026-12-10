import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "dashboard_auth";

const PUBLIC_PATHS = ["/login", "/api/login", "/api/meta/webhook", "/api/twilio/webhook", "/privacy"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const expectedPassword = process.env.DASHBOARD_PASSWORD;
  const cookiePassword = request.cookies.get(COOKIE_NAME)?.value;

  if (expectedPassword && cookiePassword === expectedPassword) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js).*)"],
};
