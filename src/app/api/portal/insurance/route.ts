import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { insuranceSchema } from "@/lib/validation"

// Patients can add coverage; staff verify and edit it.
export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, insuranceSchema)
  if (error) return error
  const policy = await prisma.insurancePolicy.create({ data: { ...data, patientId: patient.id } })
  await audit(patient.actor, "CREATE", "InsurancePolicy", policy.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ data: policy }, { status: 201 })
}
