import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { audit, parseBody, parseId, requireAdmin } from "@/lib/api"
import { prescriptionCreateSchema } from "@/lib/validation"

export async function GET(request: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const patientId = parseId(request.nextUrl.searchParams.get("patientId") ?? "")
  if (!patientId) return Response.json({ error: "patientId query param is required" }, { status: 400 })

  const prescriptions = await prisma.prescription.findMany({ where: { patientId }, orderBy: { refillDate: "asc" } })
  return Response.json({ data: prescriptions })
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { data, error } = await parseBody(request, prescriptionCreateSchema)
  if (error) return error

  try {
    const prescription = await prisma.prescription.create({ data })
    await audit("admin", "CREATE", "Prescription", prescription.id)
    return Response.json({ data: prescription }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") {
      return Response.json({ error: "Patient not found" }, { status: 404 })
    }
    throw e
  }
}
