import { NextRequest } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, patientSelect, requireStaff } from "@/lib/api"
import { patientCreateSchema } from "@/lib/validation"

export async function GET() {
  const { denied } = await requireStaff("patient:read")
  if (denied) return denied

  const patients = await prisma.patient.findMany({ select: patientSelect, orderBy: { createdAt: "desc" } })
  return Response.json({ data: patients })
}

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("patient:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, patientCreateSchema)
  if (error) return error

  try {
    const patient = await prisma.patient.create({
      data: { ...data, password: await bcrypt.hash(data.password, 12) },
      select: patientSelect,
    })
    await audit(actorOf(staff), "CREATE", "Patient", patient.id)
    return Response.json({ data: patient }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return Response.json({ error: "Email already exists" }, { status: 409 })
    }
    throw e
  }
}
