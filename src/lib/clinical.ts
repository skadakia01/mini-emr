import { prisma } from "@/lib/prisma"

type AllergyLike = { substance: string; severity: string }

// ponytail: name match only (case-insensitive, either direction). A real formulary maps brand →
// ingredient → drug class (e.g. RxNorm) so "Penicillin" also catches amoxicillin.
export function matchingAllergies<T extends AllergyLike>(allergies: T[], medicationName: string) {
  const med = medicationName.trim().toLowerCase()
  return allergies.filter((a) => {
    const sub = a.substance.trim().toLowerCase()
    return sub.length > 0 && (med.includes(sub) || sub.includes(med))
  })
}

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
