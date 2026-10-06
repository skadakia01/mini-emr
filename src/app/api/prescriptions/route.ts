import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { prescriptionCreateSchema } from "@/lib/validation"
import { allergyConflict } from "@/lib/clinical"

export async function GET(request: NextRequest) {
  const { denied } = await requireStaff("patient:read")
  if (denied) return denied
  const patientId = parseId(request.nextUrl.searchParams.get("patientId") ?? "")
  if (!patientId) return Response.json({ error: "patientId query param is required" }, { status: 400 })

  const prescriptions = await prisma.prescription.findMany({ where: { patientId }, orderBy: { refillDate: "asc" } })
  return Response.json({ data: prescriptions })
}

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("prescription:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, prescriptionCreateSchema)
  if (error) return error
  const { overrideAllergy, ...rx } = data
  const conflict = await allergyConflict(rx.patientId, rx.medicationName, overrideAllergy)
  if (conflict) return conflict

  try {
    const prescription = await prisma.prescription.create({ data: rx })
    await audit(actorOf(staff), overrideAllergy ? "CREATE_ALLERGY_OVERRIDE" : "CREATE", "Prescription", prescription.id)
    return Response.json({ data: prescription }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") {
      return Response.json({ error: "Patient not found" }, { status: 404 })
    }
    throw e
  }
}
