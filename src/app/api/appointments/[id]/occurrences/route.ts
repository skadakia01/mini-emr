import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { isOccurrence } from "@/lib/schedule-utils"
import { occurrenceStatusSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }

// Sets the status of one occurrence of a (possibly recurring) appointment.
export async function PUT(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("appointment:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const appointment = id ? await prisma.appointment.findUnique({ where: { id } }) : null
  if (!appointment) return Response.json({ error: "Appointment not found" }, { status: 404 })
  const { data, error } = await parseBody(request, occurrenceStatusSchema)
  if (error) return error
  if (!isOccurrence(appointment, data.occurrenceAt)) {
    return Response.json({ error: "No occurrence of this appointment at that time" }, { status: 400 })
  }

  const key = { appointmentId_occurrenceAt: { appointmentId: appointment.id, occurrenceAt: data.occurrenceAt } }
  if (data.status === "SCHEDULED") {
    await prisma.appointmentOutcome.deleteMany({ where: key.appointmentId_occurrenceAt })
  } else {
    await prisma.appointmentOutcome.upsert({
      where: key,
      create: { ...key.appointmentId_occurrenceAt, status: data.status },
      update: { status: data.status },
    })
  }
  await audit(actorOf(staff), `MARK_${data.status}`, "Appointment", appointment.id)
  return Response.json({ data: { status: data.status } })
}
