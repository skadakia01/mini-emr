import { NextRequest } from "next/server"
import { addHours } from "date-fns"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { isOccurrence } from "@/lib/schedule-utils"

const CANCEL_NOTICE_HOURS = 24

const schema = z.object({ appointmentId: z.number().int().positive(), occurrenceAt: z.coerce.date() })

export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, schema)
  if (error) return error

  const appt = patient.appointments.find((a) => a.id === data.appointmentId)
  if (!appt || !isOccurrence(appt, data.occurrenceAt)) {
    return Response.json({ error: "Appointment not found" }, { status: 404 })
  }
  if (data.occurrenceAt < addHours(new Date(), CANCEL_NOTICE_HOURS)) {
    return Response.json({ error: `Appointments can only be cancelled online at least ${CANCEL_NOTICE_HOURS} hours ahead. Please call the office.` }, { status: 400 })
  }

  await prisma.appointmentOutcome.upsert({
    where: { appointmentId_occurrenceAt: { appointmentId: appt.id, occurrenceAt: data.occurrenceAt } },
    create: { appointmentId: appt.id, occurrenceAt: data.occurrenceAt, status: "CANCELLED" },
    update: { status: "CANCELLED" },
  })
  await audit(patient.actor, "MARK_CANCELLED", "Appointment", appt.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ ok: true })
}
