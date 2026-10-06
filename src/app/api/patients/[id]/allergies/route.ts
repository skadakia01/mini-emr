import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { allergySchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }

export async function POST(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId) return Response.json({ error: "Patient not found" }, { status: 404 })
  const { data, error } = await parseBody(request, allergySchema)
  if (error) return error

  try {
    const allergy = await prisma.allergy.create({ data: { ...data, patientId } })
    await audit(actorOf(staff), "CREATE", "Allergy", allergy.id)
    return Response.json({ data: allergy }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") return Response.json({ error: "Patient not found" }, { status: 404 })
    throw e
  }
}
