import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { appointmentCreateSchema } from "@/lib/validation"
import { providerIdFor } from "@/lib/booking"

export async function GET(request: NextRequest) {
  const { denied } = await requireStaff("patient:read")
  if (denied) return denied
  const patientId = parseId(request.nextUrl.searchParams.get("patientId") ?? "")
  if (!patientId) return Response.json({ error: "patientId query param is required" }, { status: 400 })

  const appointments = await prisma.appointment.findMany({ where: { patientId }, orderBy: { dateTime: "asc" } })
  return Response.json({ data: appointments })
}

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("appointment:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, appointmentCreateSchema)
  if (error) return error

  try {
    const appointment = await prisma.appointment.create({ data: { ...data, providerId: await providerIdFor(data.providerName) } })
    await audit(actorOf(staff), "CREATE", "Appointment", appointment.id)
    return Response.json({ data: appointment }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") {
      return Response.json({ error: "Patient not found" }, { status: 404 })
    }
    throw e
  }
}
