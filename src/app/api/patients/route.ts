import { NextRequest } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, patientSelect, requireStaff } from "@/lib/api"
import { patientCreateSchema } from "@/lib/validation"
import { PAGE_SIZE, patientSearchWhere } from "@/lib/search"

// ?q= searches name/email/phone (used by the ⌘K palette); results are capped.
export async function GET(request: NextRequest) {
  const { denied } = await requireStaff("patient:read")
  if (denied) return denied

  const q = request.nextUrl.searchParams.get("q") ?? undefined
  const patients = await prisma.patient.findMany({
    where: patientSearchWhere(q),
    select: patientSelect,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: q ? 8 : PAGE_SIZE,
  })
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
