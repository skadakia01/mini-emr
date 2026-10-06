import { prisma } from "@/lib/prisma"
import { createForPatient } from "@/lib/api"
import { labSchema } from "@/lib/validation"
import { sendPush } from "@/lib/push"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", labSchema, "LabResult", async (data, patientId, staff) => {
    const lab = await prisma.labResult.create({ data: { ...data, patientId, enteredById: staff.id } })
    await sendPush({ patientId }, { title: "New test result", body: "A new result is in your health record.", url: "/health" })
    return lab
  })
}
