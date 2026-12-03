import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { ACTING_AS_COOKIE, getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { actingAsSchema } from "@/lib/validation"

// Caregiver record switch. The cookie only names a record; getPatientFromSession re-checks the
// proxy link on every request, so revoking access takes effect immediately.
export async function POST(request: Request) {
  const session = await getPatientFromSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, actingAsSchema)
  if (error) return error
  const accountId = session.account.id

  const res = NextResponse.json({ ok: true })
  if (data.patientId === null || data.patientId === accountId) {
    res.cookies.delete(ACTING_AS_COOKIE)
    return res
  }
  const link = await prisma.patientProxy.findFirst({ where: { patientId: data.patientId, proxyId: accountId, revokedAt: null } })
  if (!link) return Response.json({ error: "You don't have access to that record" }, { status: 403 })
  await audit(`patient:${accountId}`, "PROXY_SWITCH", "Patient", data.patientId)
  res.cookies.set(ACTING_AS_COOKIE, String(data.patientId), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 8,
  })
  return res
}
