// FHIR R4 export (JSON Bundle) for patient access and interoperability.
// Mapping is intentionally minimal; profiles (e.g. US Core) can be layered on later.

type Coding = { system: string; code: string; display?: string }
const LOINC = "http://loinc.org"
const VITAL_CODES: Record<string, { code: string; display: string; unit: string; ucum: string }> = {
  heartRate: { code: "8867-4", display: "Heart rate", unit: "beats/minute", ucum: "/min" },
  temperatureC: { code: "8310-5", display: "Body temperature", unit: "°C", ucum: "Cel" },
  weightKg: { code: "29463-7", display: "Body weight", unit: "kg", ucum: "kg" },
  heightCm: { code: "8302-2", display: "Body height", unit: "cm", ucum: "cm" },
  spo2: { code: "59408-5", display: "Oxygen saturation by pulse oximetry", unit: "%", ucum: "%" },
}

type Input = {
  patient: { id: number; firstName: string; lastName: string; email: string; phone: string | null; address: string | null; dateOfBirth: Date | null }
  problems: { id: number; code: string | null; description: string; status: string; onsetDate: Date | null; resolvedAt: Date | null }[]
  allergies: { id: number; substance: string; reaction: string | null; severity: string }[]
  prescriptions: { id: number; medicationName: string; dosage: string; quantity: number; refillSchedule: string }[]
  vitals: { id: number; recordedAt: Date; systolic: number | null; diastolic: number | null; heartRate: number | null; temperatureC: number | null; weightKg: number | null; heightCm: number | null; spo2: number | null }[]
  labs: { id: number; testName: string; value: number; unit: string; refLow: number | null; refHigh: number | null; collectedAt: Date }[]
  immunizations: { id: number; vaccine: string; cvxCode: string | null; administeredAt: Date; lotNumber: string | null; doseNumber: number | null }[]
}

const ref = (p: { id: number }) => ({ reference: `Patient/${p.id}` })
const day = (d: Date) => d.toISOString().slice(0, 10)

export function buildFhirBundle({ patient, problems, allergies, prescriptions, vitals, labs, immunizations }: Input) {
  const subject = ref(patient)
  const vitalsCategory = { coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs" }] }
  const labCategory = { coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "laboratory" }] }

  const resources: Record<string, unknown>[] = [
    {
      resourceType: "Patient",
      id: String(patient.id),
      name: [{ family: patient.lastName, given: [patient.firstName] }],
      telecom: [{ system: "email", value: patient.email }, ...(patient.phone ? [{ system: "phone", value: patient.phone }] : [])],
      ...(patient.dateOfBirth && { birthDate: day(patient.dateOfBirth) }),
      ...(patient.address && { address: [{ text: patient.address }] }),
    },
    ...problems.map((p) => ({
      resourceType: "Condition",
      id: `condition-${p.id}`,
      subject,
      clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: p.status === "ACTIVE" ? "active" : "resolved" }] },
      code: {
        text: p.description,
        ...(p.code && { coding: [{ system: "http://hl7.org/fhir/sid/icd-10-cm", code: p.code, display: p.description }] }),
      },
      ...(p.onsetDate && { onsetDateTime: p.onsetDate.toISOString() }),
      ...(p.resolvedAt && { abatementDateTime: p.resolvedAt.toISOString() }),
    })),
    ...allergies.map((a) => ({
      resourceType: "AllergyIntolerance",
      id: `allergy-${a.id}`,
      patient: subject,
      code: { text: a.substance },
      criticality: a.severity === "SEVERE" ? "high" : "low",
      ...(a.reaction && { reaction: [{ manifestation: [{ text: a.reaction }], severity: a.severity.toLowerCase() }] }),
    })),
    ...prescriptions.map((m) => ({
      resourceType: "MedicationRequest",
      id: `medication-${m.id}`,
      status: "active",
      intent: "order",
      subject,
      medicationCodeableConcept: { text: `${m.medicationName} ${m.dosage}` },
      dispenseRequest: { quantity: { value: m.quantity } },
    })),
    ...vitals.flatMap((v) => {
      const out: Record<string, unknown>[] = []
      if (v.systolic != null && v.diastolic != null) {
        out.push({
          resourceType: "Observation",
          id: `vital-${v.id}-bp`,
          status: "final",
          category: [vitalsCategory],
          code: { coding: [{ system: LOINC, code: "85354-9", display: "Blood pressure panel" }] as Coding[] },
          subject,
          effectiveDateTime: v.recordedAt.toISOString(),
          component: [
            { code: { coding: [{ system: LOINC, code: "8480-6", display: "Systolic blood pressure" }] }, valueQuantity: { value: v.systolic, unit: "mmHg", system: "http://unitsofmeasure.org", code: "mm[Hg]" } },
            { code: { coding: [{ system: LOINC, code: "8462-4", display: "Diastolic blood pressure" }] }, valueQuantity: { value: v.diastolic, unit: "mmHg", system: "http://unitsofmeasure.org", code: "mm[Hg]" } },
          ],
        })
      }
      for (const [k, c] of Object.entries(VITAL_CODES)) {
        const value = v[k as keyof typeof v]
        if (value == null) continue
        out.push({
          resourceType: "Observation",
          id: `vital-${v.id}-${c.code}`,
          status: "final",
          category: [vitalsCategory],
          code: { coding: [{ system: LOINC, code: c.code, display: c.display }] },
          subject,
          effectiveDateTime: v.recordedAt.toISOString(),
          valueQuantity: { value, unit: c.unit, system: "http://unitsofmeasure.org", code: c.ucum },
        })
      }
      return out
    }),
    ...labs.map((l) => ({
      resourceType: "Observation",
      id: `lab-${l.id}`,
      status: "final",
      category: [labCategory],
      code: { text: l.testName },
      subject,
      effectiveDateTime: l.collectedAt.toISOString(),
      valueQuantity: { value: l.value, unit: l.unit },
      ...((l.refLow != null || l.refHigh != null) && {
        referenceRange: [{ ...(l.refLow != null && { low: { value: l.refLow, unit: l.unit } }), ...(l.refHigh != null && { high: { value: l.refHigh, unit: l.unit } }) }],
      }),
    })),
    ...immunizations.map((i) => ({
      resourceType: "Immunization",
      id: `immunization-${i.id}`,
      status: "completed",
      patient: subject,
      vaccineCode: {
        text: i.vaccine,
        ...(i.cvxCode && { coding: [{ system: "http://hl7.org/fhir/sid/cvx", code: i.cvxCode, display: i.vaccine }] }),
      },
      occurrenceDateTime: i.administeredAt.toISOString(),
      ...(i.lotNumber && { lotNumber: i.lotNumber }),
      ...(i.doseNumber && { protocolApplied: [{ doseNumberPositiveInt: i.doseNumber }] }),
    })),
  ]

  return {
    resourceType: "Bundle",
    type: "collection",
    timestamp: new Date().toISOString(),
    entry: resources.map((resource) => ({ fullUrl: `urn:uuid:${resource.resourceType}-${resource.id}`, resource })),
  }
}

/** Loads everything the bundle needs for one patient. */
export async function loadFhirInput(prisma: typeof import("@/lib/prisma").prisma, patientId: number): Promise<Input | null> {
  const p = await prisma.patient.findUnique({
    where: { id: patientId },
    omit: { password: true },
    include: { problems: true, allergies: true, prescriptions: true, vitals: true, labResults: true, immunizations: true },
  })
  if (!p) return null
  return { patient: p, problems: p.problems, allergies: p.allergies, prescriptions: p.prescriptions, vitals: p.vitals, labs: p.labResults, immunizations: p.immunizations }
}
