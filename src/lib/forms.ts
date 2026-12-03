import { addMonths } from "date-fns"
import { prisma } from "@/lib/prisma"
import { FORMS, type FormDef } from "@/config/forms"

export type FormStatus = { def: FormDef; state: "signed" | "needed" | "renew"; signedAt: Date | null; required: boolean }

/** Status of every form for a patient. `needsTelehealth` adds the video consent to the required set. */
export async function formStatuses(patientId: number, needsTelehealth: boolean, now = new Date()): Promise<FormStatus[]> {
  const subs = await prisma.formSubmission.findMany({ where: { patientId }, orderBy: { signedAt: "desc" }, select: { kind: true, version: true, signedAt: true } })
  return FORMS.map((def) => {
    const latest = subs.find((s) => s.kind === def.kind)
    const required = def.requiredFor === "ALL" || needsTelehealth
    if (!latest) return { def, state: "needed" as const, signedAt: null, required }
    const stale = latest.version < def.version || (def.renewMonths !== undefined && addMonths(latest.signedAt, def.renewMonths) < now)
    return { def, state: stale ? ("renew" as const) : ("signed" as const), signedAt: latest.signedAt, required }
  })
}

export const formsDue = (statuses: FormStatus[]) => statuses.filter((s) => s.required && s.state !== "signed")
