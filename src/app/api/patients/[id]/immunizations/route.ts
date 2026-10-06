import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { immunizationSchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", immunizationSchema, "Immunization", (data, patientId, staff) =>
    prisma.immunization.create({ data: { ...data, patientId, recordedById: staff.id } }),
  )
}
