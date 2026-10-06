import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { labSchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", labSchema, "LabResult", (data, patientId, staff) =>
    prisma.labResult.create({ data: { ...data, patientId, enteredById: staff.id } }),
  )
}
