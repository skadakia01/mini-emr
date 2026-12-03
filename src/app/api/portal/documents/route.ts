import { NextRequest } from "next/server"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, rateLimit, tooManyRequests } from "@/lib/api"
import { readUpload } from "@/lib/documents"
import { saveDocument } from "@/lib/storage"

export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!(await rateLimit(`upload:${patient.id}`, 20, 60 * 60_000))) return tooManyRequests()
  const up = await readUpload(await request.formData())
  if ("error" in up) return Response.json({ error: up.error }, { status: 400 })

  const saved = await saveDocument({ patientId: patient.id, filename: up.filename, mimeType: up.mimeType, category: up.category, bytes: up.bytes, uploadedByPatient: true })
  if ("error" in saved) return Response.json({ error: saved.error }, { status: 422 })
  await audit(patient.actor, "UPLOAD", "Document", saved.doc.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ data: saved.doc }, { status: 201 })
}
