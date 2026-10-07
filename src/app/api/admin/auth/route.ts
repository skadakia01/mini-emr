import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { STAFF_COOKIE, STAFF_SESSION_TTL, createStaffToken } from "@/lib/staff-session"
import { audit, clientIp, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { loginSchema } from "@/lib/validation"
import { DUMMY_HASH } from "@/lib/passwords"
import { verifyTotp } from "@/lib/totp"
import { openString } from "@/lib/crypto-box"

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

  if (staff.totpEnabled) {
    if (!data.code) return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app", needs2fa: true }, { status: 401 })
    const step = staff.totpSecret ? verifyTotp(openString(staff.totpSecret), data.code) : null
    // Each code works once: the step must be newer than the last one used.
    if (step === null || (staff.totpLastStep !== null && step <= staff.totpLastStep)) {
      await audit("anonymous", "LOGIN_FAILED_2FA", "StaffSession", staff.id)
      return NextResponse.json({ error: "That code didn't work. Try the current one.", needs2fa: true }, { status: 401 })
    }
    await prisma.staff.update({ where: { id: staff.id }, data: { totpLastStep: step } })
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
