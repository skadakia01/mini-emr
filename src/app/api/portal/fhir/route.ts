import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit } from "@/lib/api"
import { buildFhirBundle, loadFhirInput } from "@/lib/fhir"

// Patient right of access: their full record as a FHIR R4 Bundle.
export async function GET() {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const input = await loadFhirInput(prisma, patient.id)
  await audit(patient.actor, "EXPORT_FHIR", "Patient", patient.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return new Response(JSON.stringify(buildFhirBundle(input!), null, 2), {
    headers: { "Content-Type": "application/fhir+json", "Content-Disposition": 'attachment; filename="my-health-record.fhir.json"' },
  })
}
