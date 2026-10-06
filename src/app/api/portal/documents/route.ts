import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, rateLimit, tooManyRequests } from "@/lib/api"
import { readUpload } from "@/lib/documents"

export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!rateLimit(`upload:${patient.id}`, 20, 60 * 60_000)) return tooManyRequests()
  const up = await readUpload(await request.formData())
  if ("error" in up) return Response.json({ error: up.error }, { status: 400 })

  const doc = await prisma.document.create({
    data: { patientId: patient.id, filename: up.filename, mimeType: up.mimeType, size: up.size, category: up.category, data: up.bytes, uploadedByPatient: true },
    select: { id: true, filename: true },
  })
  await audit(`patient:${patient.id}`, "UPLOAD", "Document", doc.id)
  return Response.json({ data: doc }, { status: 201 })
}
