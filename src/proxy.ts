import { NextRequest, NextResponse } from "next/server"
import { getToken } from "next-auth/jwt"
import { STAFF_COOKIE, parseStaffToken } from "@/lib/staff-token"

// Optimistic redirects only. Real authorization happens in each route handler / page.
const PORTAL_ROUTES = ["/dashboard", "/appointments", "/prescriptions", "/profile", "/health", "/messages", "/visit", "/billing", "/documents", "/screenings", "/access-log", "/forms"]

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (PORTAL_ROUTES.some((r) => pathname === r || pathname.startsWith(r + "/"))) {
    if (!(await getToken({ req }))) return NextResponse.redirect(new URL("/login", req.url))
  }

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    if (!parseStaffToken(req.cookies.get(STAFF_COOKIE)?.value)) {
      return NextResponse.redirect(new URL("/admin/login", req.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/dashboard", "/appointments/:path*", "/forms/:path*", "/prescriptions", "/profile", "/health", "/messages/:path*", "/visit/:path*", "/billing/:path*", "/documents", "/screenings", "/access-log", "/admin/:path*"],
}
