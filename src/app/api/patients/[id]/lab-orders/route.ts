import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { labOrderSchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "lab:order", labOrderSchema, "LabOrder", (data, patientId, staff) =>
    prisma.labOrder.create({ data: { ...data, patientId, orderedById: staff.id } }),
  )
}
