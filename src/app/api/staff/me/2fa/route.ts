import { NextRequest } from "next/server"
import QRCode from "qrcode"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { getCurrentStaff } from "@/lib/staff-session"
import { newTotpSecret, otpauthUrl, verifyTotp } from "@/lib/totp"
import { openString, sealString } from "@/lib/crypto-box"
import { getSettings } from "@/lib/settings"
import { totpCodeSchema } from "@/lib/validation"

// Uses getCurrentStaff directly (not requireStaff) so people who *must* enroll can reach it.

/** Start enrollment: new secret (not active until confirmed with a code). */
export async function POST() {
  const staff = await getCurrentStaff()
  if (!staff) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (staff.totpEnabled) return Response.json({ error: "Two-factor is already on. Turn it off first to re-enroll." }, { status: 409 })
  const secret = newTotpSecret()
  await prisma.staff.update({ where: { id: staff.id }, data: { totpSecret: sealString(secret), totpEnabled: false, totpLastStep: null } })
  const url = otpauthUrl(secret, staff.email, (await getSettings()).name)
  return Response.json({ data: { secret, otpauthUrl: url, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) } })
}

/** Confirm enrollment with a code from the app. */
export async function PUT(request: NextRequest) {
  const staff = await getCurrentStaff()
  if (!staff) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!(await rateLimit(`2fa:${staff.id}`, 10))) return tooManyRequests()
  const { data, error } = await parseBody(request, totpCodeSchema)
  if (error) return error
  const row = await prisma.staff.findUniqueOrThrow({ where: { id: staff.id } })
  const step = row.totpSecret ? verifyTotp(openString(row.totpSecret), data.code) : null
  if (step === null) return Response.json({ error: "That code didn't match. Check your phone's clock and try the current code." }, { status: 400 })
  await prisma.staff.update({ where: { id: staff.id }, data: { totpEnabled: true, totpLastStep: step } })
  await audit(actorOf(staff), "ENABLE_2FA", "Staff", staff.id)
  return Response.json({ ok: true })
}

/** Turn off (requires a current code). Blocked when the practice requires 2FA. */
export async function DELETE(request: NextRequest) {
  const staff = await getCurrentStaff()
  if (!staff) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if ((await getSettings()).require2fa) return Response.json({ error: "Your practice requires two-factor authentication." }, { status: 409 })
  if (!(await rateLimit(`2fa:${staff.id}`, 10))) return tooManyRequests()
  const { data, error } = await parseBody(request, totpCodeSchema)
  if (error) return error
  const row = await prisma.staff.findUniqueOrThrow({ where: { id: staff.id } })
  if (!row.totpSecret || verifyTotp(openString(row.totpSecret), data.code) === null) return Response.json({ error: "That code didn't match." }, { status: 400 })
  await prisma.staff.update({ where: { id: staff.id }, data: { totpEnabled: false, totpSecret: null, totpLastStep: null } })
  await audit(actorOf(staff), "DISABLE_2FA", "Staff", staff.id)
  return Response.json({ ok: true })
}
