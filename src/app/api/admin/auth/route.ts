import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { STAFF_COOKIE, passwordLoginAllowed, setStaffSessionCookie } from "@/lib/staff-session"
import { audit, clientIp, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { loginSchema } from "@/lib/validation"
import { DUMMY_HASH } from "@/lib/passwords"
import { verifyTotp } from "@/lib/totp"
import { openString } from "@/lib/crypto-box"
import { CLEAR_LOCKOUT, LOCKED_MESSAGE, afterFailedLogin, isLocked } from "@/lib/lockout"

async function recordFailure(staff: { id: number; failedLogins: number }) {
  const { data, locked } = afterFailedLogin(staff.failedLogins)
  await prisma.staff.update({ where: { id: staff.id }, data })
  if (locked) await audit("system", "ACCOUNT_LOCKED", "Staff", staff.id)
}

export async function POST(req: NextRequest) {
  if (!(await rateLimit(`staff-login:${await clientIp()}`))) return tooManyRequests()
  const { data, error } = await parseBody(req, loginSchema)
  if (error) return error

  const staff = await prisma.staff.findUnique({ where: { email: data.email } })
  // Always run bcrypt so response time doesn't reveal which emails exist.
  const ok = await bcrypt.compare(data.password, staff?.password ?? DUMMY_HASH)
  if (staff && isLocked(staff)) {
    await audit("anonymous", "LOGIN_LOCKED", "StaffSession", staff.id)
    return NextResponse.json({ error: LOCKED_MESSAGE }, { status: 423 })
  }
  if (!staff || !ok || !staff.active) {
    if (staff?.active) await recordFailure(staff)
    await audit("anonymous", "LOGIN_FAILED", "StaffSession", staff?.id)
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
  }
  if (!passwordLoginAllowed(staff.role)) {
    return NextResponse.json({ error: "Your practice signs in with single sign-on. Use \"Sign in with SSO\"." }, { status: 403 })
  }

  if (staff.totpEnabled) {
    if (!data.code) return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app", needs2fa: true }, { status: 401 })
    const step = staff.totpSecret ? verifyTotp(openString(staff.totpSecret), data.code) : null
    // Each code works once: the step must be newer than the last one used.
    if (step === null || (staff.totpLastStep !== null && step <= staff.totpLastStep)) {
      await recordFailure(staff)
      await audit("anonymous", "LOGIN_FAILED_2FA", "StaffSession", staff.id)
      return NextResponse.json({ error: "That code didn't work. Try the current one.", needs2fa: true }, { status: 401 })
    }
    await prisma.staff.update({ where: { id: staff.id }, data: { totpLastStep: step } })
  }

  if (staff.failedLogins > 0) await prisma.staff.update({ where: { id: staff.id }, data: CLEAR_LOCKOUT })
  await audit(`staff:${staff.id}`, "LOGIN", "StaffSession", staff.id)
  const res = NextResponse.json({ ok: true })
  setStaffSessionCookie(res, staff.id)
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete(STAFF_COOKIE)
  return res
}
