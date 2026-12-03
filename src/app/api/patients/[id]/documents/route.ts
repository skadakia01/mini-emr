import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"
import { readUpload } from "@/lib/documents"
import { saveDocument } from "@/lib/storage"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("document:write")
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId || !(await prisma.patient.count({ where: { id: patientId } }))) {
    return Response.json({ error: "Patient not found" }, { status: 404 })
  }
  const up = await readUpload(await request.formData())
  if ("error" in up) return Response.json({ error: up.error }, { status: 400 })

  const saved = await saveDocument({ patientId, filename: up.filename, mimeType: up.mimeType, category: up.category, bytes: up.bytes, uploadedByStaffId: staff.id })
  if ("error" in saved) return Response.json({ error: saved.error }, { status: 422 })
  await audit(actorOf(staff), "UPLOAD", "Document", saved.doc.id)
  return Response.json({ data: saved.doc }, { status: 201 })
}
