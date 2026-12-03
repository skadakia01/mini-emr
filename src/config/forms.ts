// Intake and consent forms patients sign online. Bump `version` when the text changes: everyone is
// asked to sign the new version. Legal wording here is a starting point; have it reviewed for your
// state, and have any translation done by a qualified medical translator.

export type FormField =
  | { id: string; label: string; type: "text" | "textarea"; required?: boolean; max?: number }
  | { id: string; label: string; type: "yesno"; required?: boolean }
  | { id: string; label: string; type: "agree" } // must be checked

export type FormDef = {
  kind: string
  version: number
  title: string
  summary: string
  /** Shown above the fields, one paragraph per entry. */
  text?: string[]
  fields: FormField[]
  /** Ask again after this many months (omit = sign once per version). */
  renewMonths?: number
  /** Which visits need it before check-in. */
  requiredFor: "ALL" | "TELEHEALTH"
}

export const FORMS: FormDef[] = [
  {
    kind: "INTAKE",
    version: 1,
    title: "Health history (intake)",
    summary: "Your medical history, medications and lifestyle. Updated once a year.",
    renewMonths: 12,
    requiredFor: "ALL",
    fields: [
      { id: "conditions", label: "Ongoing medical conditions", type: "textarea", max: 1000 },
      { id: "surgeries", label: "Past surgeries or hospital stays", type: "textarea", max: 1000 },
      { id: "medications", label: "Medications, vitamins and supplements you take (name and dose)", type: "textarea", max: 1500 },
      { id: "familyHistory", label: "Family history (heart disease, diabetes, cancer, etc.)", type: "textarea", max: 1000 },
      { id: "smoking", label: "Do you smoke or vape?", type: "yesno", required: true },
      { id: "alcohol", label: "Do you drink alcohol more than 2 days a week?", type: "yesno", required: true },
      { id: "pharmacy", label: "Preferred pharmacy (name and location)", type: "text", max: 200 },
      { id: "emergencyContact", label: "Emergency contact (name and phone)", type: "text", required: true, max: 200 },
    ],
  },
  {
    kind: "CONSENT_TREATMENT",
    version: 1,
    title: "Consent to treatment",
    summary: "Permission for us to examine and treat you.",
    requiredFor: "ALL",
    text: [
      "I consent to examination, evaluation and treatment by the providers of this practice, including routine tests and procedures they consider necessary.",
      "I understand that no guarantee has been made about the results of any treatment, and that I may ask questions and refuse any treatment at any time.",
      "I authorize the practice to bill my insurance on my behalf and I understand I am responsible for any amounts insurance does not pay.",
    ],
    fields: [{ id: "agree", label: "I have read and agree to the above.", type: "agree" }],
  },
  {
    kind: "HIPAA_NOTICE",
    version: 1,
    title: "Notice of privacy practices",
    summary: "Confirms you received how we use and protect your health information.",
    requiredFor: "ALL",
    text: [
      "Our Notice of Privacy Practices explains how we may use and share your health information for treatment, payment and health-care operations, and your rights to see, copy and correct your records, and to get a list of who we shared them with.",
      "You can see every time our staff opened your chart under My profile → Who accessed my record.",
    ],
    fields: [{ id: "ack", label: "I acknowledge that I received the Notice of Privacy Practices.", type: "agree" }],
  },
  {
    kind: "TELEHEALTH_CONSENT",
    version: 1,
    title: "Video visit consent",
    summary: "Needed before your first video visit.",
    requiredFor: "TELEHEALTH",
    text: [
      "Video visits use an encrypted connection directly between you and your provider. Some conditions can't be fully evaluated by video, and your provider may ask you to come in.",
      "In an emergency, call 911. Do not use video visits for emergencies.",
      "I will take the visit from a private place, and I may stop the video visit at any time.",
    ],
    fields: [{ id: "agree", label: "I consent to receive care by video.", type: "agree" }],
  },
]

export const formByKind = (kind: string) => FORMS.find((f) => f.kind === kind)

/** Validates answers against a definition. Returns an error message or null. */
export function checkAnswers(def: FormDef, answers: Record<string, string | boolean>) {
  for (const f of def.fields) {
    const v = answers[f.id]
    if (f.type === "agree" && v !== true) return `Please check: "${f.label}"`
    if (f.type === "yesno" && f.required && typeof v !== "boolean") return `Please answer: "${f.label}"`
    if ((f.type === "text" || f.type === "textarea") && f.required && (typeof v !== "string" || !v.trim())) return `Please fill in: "${f.label}"`
    if ((f.type === "text" || f.type === "textarea") && typeof v === "string" && v.length > (f.max ?? 2000)) return `"${f.label}" is too long`
  }
  const known = new Set(def.fields.map((f) => f.id))
  if (Object.keys(answers).some((k) => !known.has(k))) return "Unexpected answers"
  return null
}
