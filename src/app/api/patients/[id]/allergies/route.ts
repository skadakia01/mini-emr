import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { allergySchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", allergySchema, "Allergy", (data, patientId) =>
    prisma.allergy.create({ data: { ...data, patientId } }),
  )
}
