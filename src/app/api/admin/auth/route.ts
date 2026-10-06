import { NextRequest, NextResponse } from "next/server"
import { ADMIN_COOKIE, ADMIN_SESSION_TTL, createAdminToken, safeEqual } from "@/lib/admin-session"
import { audit, clientIp, rateLimit, tooManyRequests } from "@/lib/api"

export async function POST(req: NextRequest) {
  if (!rateLimit(`admin-login:${await clientIp()}`)) return tooManyRequests()

  const { password } = await req.json().catch(() => ({}))
  const expected = process.env.ADMIN_PASSWORD
  if (!expected || typeof password !== "string" || !safeEqual(password, expected)) {
    await audit("anonymous", "LOGIN_FAILED", "AdminSession")
    return NextResponse.json({ error: "Invalid password" }, { status: 401 })
  }

  await audit("admin", "LOGIN", "AdminSession")
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ADMIN_COOKIE, createAdminToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: ADMIN_SESSION_TTL,
    path: "/",
  })
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete(ADMIN_COOKIE)
  return res
}
