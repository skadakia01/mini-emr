import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { notificationPrefsSchema } from "@/lib/validation"
import { LOCALE_COOKIE } from "@/lib/i18n"

// Channel preferences belong to the record being viewed (whose phone/email gets the alerts);
// language belongs to the signed-in person.
export async function PATCH(request: Request) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, notificationPrefsSchema)
  if (error) return error
  const { locale, ...channels } = data
  if (channels.notifySms && !patient.phone) return Response.json({ error: "Add a mobile number first to get text messages." }, { status: 400 })

  if (Object.keys(channels).length) await prisma.patient.update({ where: { id: patient.id }, data: channels })
  if (locale) await prisma.patient.update({ where: { id: patient.account.id }, data: { locale } })
  await audit(patient.actor, "UPDATE_PREFERENCES", "Patient", patient.id, { fields: Object.keys(data) })

  const res = NextResponse.json({ ok: true })
  if (locale) res.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" })
  return res
}

// Signed-out language choice (login page): cookie only.
export async function POST(request: Request) {
  const { data, error } = await parseBody(request, notificationPrefsSchema.pick({ locale: true }))
  if (error || !data.locale) return error ?? Response.json({ error: "locale required" }, { status: 400 })
  const res = NextResponse.json({ ok: true })
  res.cookies.set(LOCALE_COOKIE, data.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" })
  return res
}
