import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { getCurrentStaff, STAFF_COOKIE, STAFF_SESSION_TTL, createStaffToken } from "@/lib/staff-session"
import { hashPassword } from "@/lib/passwords"
import { changePasswordSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  const staff = await getCurrentStaff()
  if (!staff) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!(await rateLimit(`staff-pw:${staff.id}`))) return tooManyRequests()
  const { data, error } = await parseBody(request, changePasswordSchema)
  if (error) return error

  const row = await prisma.staff.findUniqueOrThrow({ where: { id: staff.id } })
  if (!(await bcrypt.compare(data.currentPassword, row.password))) {
    return Response.json({ error: "Current password is incorrect" }, { status: 400 })
  }
  const changedAt = new Date()
  await prisma.staff.update({
    where: { id: staff.id },
    data: { password: await hashPassword(data.newPassword), passwordChangedAt: changedAt },
  })
  await audit(actorOf(staff), "CHANGE_PASSWORD", "Staff", staff.id)

  // Other sessions are now invalid; keep this one by issuing a fresh token.
  const res = NextResponse.json({ ok: true })
  res.cookies.set(STAFF_COOKIE, createStaffToken(staff.id, changedAt.getTime() + 1), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: STAFF_SESSION_TTL,
    path: "/",
  })
  return res
}
