import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"
import { readUpload } from "@/lib/documents"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("document:write")
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId || !(await prisma.patient.count({ where: { id: patientId } }))) {
    return Response.json({ error: "Patient not found" }, { status: 404 })
  }
  const up = await readUpload(await request.formData())
  if ("error" in up) return Response.json({ error: up.error }, { status: 400 })

  const doc = await prisma.document.create({
    data: { patientId, filename: up.filename, mimeType: up.mimeType, size: up.size, category: up.category, data: up.bytes, uploadedByStaffId: staff.id },
    select: { id: true, filename: true },
  })
  await audit(actorOf(staff), "UPLOAD", "Document", doc.id)
  return Response.json({ data: doc }, { status: 201 })
}
