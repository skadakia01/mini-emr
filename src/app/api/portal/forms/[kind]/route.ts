import { format } from "date-fns"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, clientIp, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { formSubmitSchema } from "@/lib/validation"
import { checkAnswers, formByKind } from "@/config/forms"
import { renderPdf, type PdfLine } from "@/lib/pdf"
import { saveDocument } from "@/lib/storage"
import { getSettings } from "@/lib/settings"

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()

// Signs a form: validates answers, renders a PDF record of exactly what was signed, stores it as a
// document (into the staff review queue) and records the submission.
export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!(await rateLimit(`form:${patient.account.id}`, 20, 60 * 60_000))) return tooManyRequests()
  const def = formByKind((await params).kind)
  if (!def) return Response.json({ error: "Unknown form" }, { status: 404 })
  const { data, error } = await parseBody(request, formSubmitSchema)
  if (error) return error
  const problem = checkAnswers(def, data.answers)
  if (problem) return Response.json({ error: problem }, { status: 400 })

  // The signer is whoever is signed in: the patient, or their caregiver.
  const signer = `${patient.account.firstName} ${patient.account.lastName}`
  if (norm(data.signatureName) !== norm(signer)) {
    return Response.json({ error: `Please type your full name exactly as "${signer}" to sign.` }, { status: 400 })
  }

  const now = new Date()
  const ip = await clientIp()
  const settings = await getSettings()
  const lines: PdfLine[] = [
    { text: settings.name, size: 10 },
    { text: def.title, size: 18, bold: true, gapBefore: 6 },
    { text: `Form ${def.kind} · version ${def.version}`, size: 9 },
    { text: `Patient: ${patient.firstName} ${patient.lastName}${patient.dateOfBirth ? ` · DOB ${patient.dateOfBirth.toISOString().slice(0, 10)}` : ""}`, gapBefore: 12 },
    ...(def.text ?? []).map((p) => ({ text: p, gapBefore: 8 })),
    ...def.fields.flatMap((f): PdfLine[] => {
      const v = data.answers[f.id]
      const answer = f.type === "agree" ? (v === true ? "[x] Agreed" : "[ ] Not agreed") : f.type === "yesno" ? (v === true ? "Yes" : v === false ? "No" : "-") : String(v ?? "").trim() || "-"
      return [{ text: f.label, bold: true, gapBefore: 10 }, { text: answer }]
    }),
    { text: "Electronic signature", bold: true, size: 12, gapBefore: 20 },
    { text: `Signed by typing the name "${data.signatureName}" on ${format(now, "MMMM d, yyyy 'at' h:mm a")} (UTC ${now.toISOString()}) from IP ${ip}.` },
    ...(patient.viaProxy ? [{ text: `Signed by ${signer} as the patient's ${patient.viaProxy.relationship.toLowerCase()} (caregiver access).` }] : []),
  ]
  const saved = await saveDocument({
    patientId: patient.id,
    filename: `${def.title} (signed ${format(now, "yyyy-MM-dd")}).pdf`,
    mimeType: "application/pdf",
    category: def.kind === "INTAKE" ? "OTHER" : "CONSENT",
    bytes: renderPdf(lines),
    uploadedByPatient: true,
  })
  if ("error" in saved) return Response.json({ error: saved.error }, { status: 422 })

  const submission = await prisma.formSubmission.create({
    data: {
      patientId: patient.id, kind: def.kind, version: def.version, answers: data.answers, signatureName: data.signatureName,
      signedAt: now, ip, documentId: saved.doc.id, signedByProxyId: patient.viaProxy ? patient.account.id : null,
    },
  })
  await audit(patient.actor, "SIGN_FORM", "FormSubmission", submission.id, { kind: def.kind, ...(patient.viaProxy && { forPatientId: patient.id }) })
  return Response.json({ data: { id: submission.id, documentId: saved.doc.id } }, { status: 201 })
}
