import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const BLOCKED_PREFIXES = [
  "/genba-suite",
  "/kouban",
  "/logmemo",
  "/sticky-board",
  "/hiyari",
  "/board",
  "/branches",
  "/members",
  "/reports",
  "/settings",
  "/mock-reports",
  "/hiyari-app",
];

export function middleware(request: NextRequest) {
  const isDemo = request.cookies.get("ky_demo_mode")?.value === "1";
  if (!isDemo) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (BLOCKED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/genba-suite/:path*",
    "/kouban/:path*",
    "/logmemo/:path*",
    "/sticky-board/:path*",
    "/hiyari/:path*",
    "/board/:path*",
    "/branches/:path*",
    "/members/:path*",
    "/reports/:path*",
    "/settings/:path*",
    "/mock-reports/:path*",
    "/hiyari-app/:path*",
  ],
};
