import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { getCurrentStaff } from "@/lib/staff-session"
import { parseBody } from "@/lib/api"
import { pushSubscriptionSchema } from "@/lib/validation"

async function owner() {
  const staff = await getCurrentStaff()
  if (staff) return { staffId: staff.id, patientId: null }
  const patient = await getPatientFromSession()
  return patient ? { staffId: null, patientId: patient.id } : null
}

// Registers this browser for the signed-in staff member or patient (re-subscribing moves ownership).
export async function POST(request: NextRequest) {
  const who = await owner()
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, pushSubscriptionSchema)
  if (error) return error
  await prisma.pushSubscription.upsert({
    where: { endpoint: data.endpoint },
    create: { endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth, ...who },
    update: { p256dh: data.keys.p256dh, auth: data.keys.auth, ...who },
  })
  return Response.json({ ok: true }, { status: 201 })
}

export async function DELETE(request: NextRequest) {
  const who = await owner()
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { endpoint } = await request.json().catch(() => ({}))
  if (typeof endpoint === "string") {
    await prisma.pushSubscription.deleteMany({ where: { endpoint, OR: [{ staffId: who.staffId ?? -1 }, { patientId: who.patientId ?? -1 }] } })
  }
  return Response.json({ ok: true })
}
