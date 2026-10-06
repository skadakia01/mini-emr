// Pure clinical rules: no DB access, safe to import from client components.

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

export type LabFlag = "NORMAL" | "LOW" | "HIGH" | "CRITICAL_LOW" | "CRITICAL_HIGH"

// ponytail: "critical" = more than half the range width outside it. Real labs send their own
// critical flags (HL7 OBX-8); use those once results come from an interface instead of manual entry.
export function labFlag(value: number, low?: number | null, high?: number | null): LabFlag {
  const width = low != null && high != null ? high - low : null
  if (low != null && value < low) return width != null && value < low - width / 2 ? "CRITICAL_LOW" : "LOW"
  if (high != null && value > high) return width != null && value > high + width / 2 ? "CRITICAL_HIGH" : "HIGH"
  return "NORMAL"
}

export function bmi(weightKg?: number | null, heightCm?: number | null) {
  if (!weightKg || !heightCm) return null
  return Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10
}
