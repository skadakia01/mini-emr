import { NextRequest } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { deleteDocumentObjects } from "@/lib/storage"
import { actorOf, audit, parseBody, parseId, patientSelect, requireStaff } from "@/lib/api"
import { patientUpdateSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Patient not found" }, { status: 404 })
const code = (e: unknown) => (e as { code?: string })?.code

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { denied } = await requireStaff("patient:read")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()

  const patient = await prisma.patient.findUnique({
    where: { id },
    select: { ...patientSelect, appointments: true, prescriptions: true },
  })
  return patient ? Response.json({ data: patient }) : notFound()
}

export async function PUT(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("patient:write")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()
  const { data, error } = await parseBody(request, patientUpdateSchema)
  if (error) return error

  try {
    const patient = await prisma.patient.update({
      where: { id },
      data: { ...data, password: data.password ? await bcrypt.hash(data.password, 12) : undefined },
      select: patientSelect,
    })
    await audit(actorOf(staff), "UPDATE", "Patient", id)
    return Response.json({ data: patient })
  } catch (e) {
    if (code(e) === "P2025") return notFound()
    if (code(e) === "P2002") return Response.json({ error: "Email already exists" }, { status: 409 })
    throw e
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("patient:delete")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()

  try {
    // Object-storage files aren't covered by the cascade: collect their keys first.
    const keys = (await prisma.document.findMany({ where: { patientId: id, storageKey: { not: null } }, select: { storageKey: true } })).map((d) => d.storageKey)
    await prisma.patient.delete({ where: { id } })
    await deleteDocumentObjects(keys)
    await audit(actorOf(staff), "DELETE", "Patient", id)
    return Response.json({ data: { deleted: true } })
  } catch (e) {
    if (code(e) === "P2025") return notFound()
    throw e
  }
}
