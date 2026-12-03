import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { refillRequestSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, refillRequestSchema)
  if (error) return error

  // Ownership check: patients can only request refills for their own prescriptions.
  if (!patient.prescriptions.some((p) => p.id === data.prescriptionId)) {
    return Response.json({ error: "Prescription not found" }, { status: 404 })
  }
  const pending = await prisma.refillRequest.count({ where: { prescriptionId: data.prescriptionId, status: "PENDING" } })
  if (pending) return Response.json({ error: "A refill request is already pending" }, { status: 409 })

  const req = await prisma.refillRequest.create({ data })
  await audit(patient.actor, "CREATE", "RefillRequest", req.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ data: req }, { status: 201 })
}
