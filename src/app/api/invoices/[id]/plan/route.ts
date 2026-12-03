import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const invoiceId = parseId((await params).id) ?? 0
  const { count } = await prisma.paymentPlan.updateMany({ where: { invoiceId, status: { in: ["ACTIVE", "FAILED"] } }, data: { status: "CANCELLED" } })
  if (!count) return Response.json({ error: "No active plan" }, { status: 404 })
  await audit(actorOf(staff), "CANCEL_PAYMENT_PLAN", "Invoice", invoiceId)
  return Response.json({ data: { cancelled: true } })
}
