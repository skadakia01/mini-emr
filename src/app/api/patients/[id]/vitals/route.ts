import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { vitalSchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", vitalSchema, "Vital", (data, patientId, staff) =>
    prisma.vital.create({ data: { ...data, patientId, recordedById: staff.id } }),
  )
}
