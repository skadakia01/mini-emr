import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { profileSchema } from "@/lib/validation"

// Patients may update contact details only; name, email and DOB are identity data owned by staff.
export async function PATCH(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, profileSchema)
  if (error) return error

  const updated = await prisma.patient.update({
    where: { id: patient.id },
    data,
    select: { phone: true, address: true },
  })
  await audit(patient.actor, "UPDATE_PROFILE", "Patient", patient.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ data: updated })
}
