import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { noteSchema } from "@/lib/validation"

// Append-only by design: there is no PUT/DELETE. Corrections are new notes.
export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", noteSchema, "ClinicalNote", (data, patientId, staff) =>
    prisma.clinicalNote.create({ data: { body: data.body, patientId, authorId: staff.id } }),
  )
}
