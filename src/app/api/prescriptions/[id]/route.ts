import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { audit, parseBody, parseId, requireAdmin } from "@/lib/api"
import { prescriptionUpdateSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Prescription not found" }, { status: 404 })
const isNotFound = (e: unknown) => (e as { code?: string })?.code === "P2025"

export async function PUT(request: NextRequest, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()
  const { data, error } = await parseBody(request, prescriptionUpdateSchema)
  if (error) return error

  try {
    const prescription = await prisma.prescription.update({ where: { id }, data })
    await audit("admin", "UPDATE", "Prescription", id)
    return Response.json({ data: prescription })
  } catch (e) {
    if (isNotFound(e)) return notFound()
    throw e
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()

  try {
    await prisma.prescription.delete({ where: { id } })
    await audit("admin", "DELETE", "Prescription", id)
    return Response.json({ data: { deleted: true } })
  } catch (e) {
    if (isNotFound(e)) return notFound()
    throw e
  }
}
