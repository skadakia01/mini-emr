import { prisma } from "@/lib/prisma"
import { HttpError, createForPatient } from "@/lib/api"
import { labSchema } from "@/lib/validation"
import { notifyPatient } from "@/lib/notify"
import { labFlag } from "@/lib/clinical-rules"
import { createSystemTask } from "@/lib/tasks"

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return createForPatient(request, params, "clinical:write", labSchema, "LabResult", async (data, patientId, staff) => {
    // A result can close an open order of the same patient.
    const order = data.labOrderId
      ? await prisma.labOrder.findFirst({ where: { id: data.labOrderId, patientId, status: { in: ["ORDERED", "COLLECTED"] } } })
      : null
    if (data.labOrderId && !order) throw new HttpError(400, "That lab order isn't open for this patient")

    const lab = await prisma.labResult.create({ data: { ...data, labOrderId: order?.id ?? null, patientId, enteredById: staff.id } })
    if (order) await prisma.labOrder.update({ where: { id: order.id }, data: { status: "RESULTED", resultedAt: new Date() } })

    // Abnormal results become a follow-up for whoever ordered the test (or any clinician).
    const flag = labFlag(data.value, data.refLow, data.refHigh)
    if (flag !== "NORMAL") {
      await createSystemTask({
        title: `${flag.startsWith("CRITICAL") ? "Critical" : "Abnormal"} result: ${data.testName} ${data.value} ${data.unit}`,
        details: "Review the result and contact the patient.",
        patientId,
        assigneeId: order?.orderedById ?? null,
        assigneeRole: "CLINICIAN",
        urgent: flag.startsWith("CRITICAL"),
        source: `lab:${lab.id}`,
      })
    }
    await notifyPatient(patientId, {
      push: { title: "New test result", body: "A new result is in your health record.", url: "/health" },
      sms: "A new test result is in your health record.",
    })
    return lab
  })
}
