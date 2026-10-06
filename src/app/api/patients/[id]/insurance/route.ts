import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { insuranceSchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "patient:write", insuranceSchema, "InsurancePolicy", (data, patientId) =>
    prisma.insurancePolicy.create({ data: { ...data, patientId } }),
  )
}
