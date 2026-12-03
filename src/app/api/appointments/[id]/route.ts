import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { appointmentUpdateSchema } from "@/lib/validation"
import { providerIdFor } from "@/lib/booking"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Appointment not found" }, { status: 404 })
const isNotFound = (e: unknown) => (e as { code?: string })?.code === "P2025"

export async function PUT(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("appointment:write")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()
  const { data, error } = await parseBody(request, appointmentUpdateSchema)
  if (error) return error

  try {
    const appointment = await prisma.appointment.update({
      where: { id },
      data: { ...data, ...(data.providerName !== undefined && { providerId: await providerIdFor(data.providerName) }) },
    })
    await audit(actorOf(staff), "UPDATE", "Appointment", id)
    return Response.json({ data: appointment })
  } catch (e) {
    if (isNotFound(e)) return notFound()
    throw e
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("appointment:write")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()

  try {
    await prisma.appointment.delete({ where: { id } })
    await audit(actorOf(staff), "DELETE", "Appointment", id)
    return Response.json({ data: { deleted: true } })
  } catch (e) {
    if (isNotFound(e)) return notFound()
    throw e
  }
}
