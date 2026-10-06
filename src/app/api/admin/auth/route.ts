import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { STAFF_COOKIE, STAFF_SESSION_TTL, createStaffToken } from "@/lib/staff-session"
import { audit, clientIp, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { loginSchema } from "@/lib/validation"
import { DUMMY_HASH } from "@/lib/passwords"

export async function POST(req: NextRequest) {
  if (!rateLimit(`staff-login:${await clientIp()}`)) return tooManyRequests()
  const { data, error } = await parseBody(req, loginSchema)
  if (error) return error

  const staff = await prisma.staff.findUnique({ where: { email: data.email } })
  // Always run bcrypt so response time doesn't reveal which emails exist.
  const ok = await bcrypt.compare(data.password, staff?.password ?? DUMMY_HASH)
  if (!staff || !ok || !staff.active) {
    await audit("anonymous", "LOGIN_FAILED", "StaffSession", staff?.id)
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
  }

  await audit(`staff:${staff.id}`, "LOGIN", "StaffSession", staff.id)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(STAFF_COOKIE, createStaffToken(staff.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: STAFF_SESSION_TTL,
    path: "/",
  })
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete(STAFF_COOKIE)
  return res
}
