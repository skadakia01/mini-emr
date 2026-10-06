import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { problemSchema } from "@/lib/validation"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", problemSchema, "Problem", (data, patientId) =>
    prisma.problem.create({
      data: { ...data, patientId, resolvedAt: data.status === "RESOLVED" ? new Date() : null },
    }),
  )
}
