import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { labOrderUpdateSchema } from "@/lib/validation"

// Nurses and clinicians record specimen collection; cancelling needs ordering rights.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { data, error } = await parseBody(request, labOrderUpdateSchema)
  if (error) return error
  const { staff, denied } = await requireStaff(data.action === "cancel" ? "lab:order" : "clinical:write")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { count } = await prisma.labOrder.updateMany({
    where: { id, status: data.action === "collected" ? "ORDERED" : { in: ["ORDERED", "COLLECTED"] } },
    data: data.action === "collected" ? { status: "COLLECTED", collectedAt: new Date() } : { status: "CANCELLED" },
  })
  if (!count) return Response.json({ error: "Order not found or already completed" }, { status: 409 })
  await audit(actorOf(staff), data.action === "collected" ? "COLLECTED" : "CANCEL", "LabOrder", id)
  return Response.json({ data: { id } })
}
