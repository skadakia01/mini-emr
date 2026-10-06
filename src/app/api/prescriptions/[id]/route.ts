import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { prescriptionUpdateSchema } from "@/lib/validation"
import { allergyConflict } from "@/lib/clinical"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Prescription not found" }, { status: 404 })
const isNotFound = (e: unknown) => (e as { code?: string })?.code === "P2025"

export async function PUT(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("prescription:write")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()
  const { data: body, error } = await parseBody(request, prescriptionUpdateSchema)
  if (error) return error
  const { overrideAllergy: override, ...data } = body

  if (data.medicationName) {
    const existing = await prisma.prescription.findUnique({ where: { id }, select: { patientId: true, medicationName: true } })
    if (!existing) return notFound()
    if (existing.medicationName !== data.medicationName) {
      const conflict = await allergyConflict(existing.patientId, data.medicationName, override)
      if (conflict) return conflict
    }
  }

  try {
    const prescription = await prisma.prescription.update({ where: { id }, data })
    await audit(actorOf(staff), "UPDATE", "Prescription", id)
    return Response.json({ data: prescription })
  } catch (e) {
    if (isNotFound(e)) return notFound()
    throw e
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("prescription:write")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()

  try {
    await prisma.prescription.delete({ where: { id } })
    await audit(actorOf(staff), "DELETE", "Prescription", id)
    return Response.json({ data: { deleted: true } })
  } catch (e) {
    if (isNotFound(e)) return notFound()
    throw e
  }
}
