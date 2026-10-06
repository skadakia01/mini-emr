import { prisma } from "@/lib/prisma"
import { matchingAllergies } from "@/lib/clinical-rules"

/** 409 response describing the conflict, or null when it's safe (or explicitly overridden). */
export async function allergyConflict(patientId: number, medicationName: string, override?: boolean) {
  if (override) return null
  const allergies = await prisma.allergy.findMany({ where: { patientId } })
  const hits = matchingAllergies(allergies, medicationName)
  if (hits.length === 0) return null
  const list = hits.map((a) => `${a.substance} (${a.severity.toLowerCase()})`).join(", ")
  return Response.json(
    { error: `Patient has a recorded allergy: ${list}.`, code: "ALLERGY_CONFLICT" },
    { status: 409 },
  )
}
