import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { invoiceTotals } from "@/lib/billing"
import { paymentSchema } from "@/lib/validation"

// Records a payment; marks the invoice PAID when the balance reaches zero. Overpayment is rejected.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, paymentSchema)
  if (error) return error

  // Serializable: two concurrent payments can't both pass the balance check.
  const result = await prisma.$transaction(async (tx) => {
    const inv = id ? await tx.invoice.findUnique({ where: { id }, include: { lines: true, payments: true } }) : null
    if (!inv) return { status: 404, error: "Invoice not found" }
    if (inv.status !== "OPEN") return { status: 409, error: "Payments can only be recorded on open invoices" }
    const { balanceCents } = invoiceTotals(inv.lines, inv.payments)
    if (data.amountCents > balanceCents) return { status: 400, error: `Amount exceeds the balance due (${(balanceCents / 100).toFixed(2)})` }
    const payment = await tx.payment.create({ data: { ...data, invoiceId: inv.id, recordedById: staff.id } })
    if (data.amountCents === balanceCents) await tx.invoice.update({ where: { id: inv.id }, data: { status: "PAID" } })
    return { status: 201, payment }
  }, { isolationLevel: "Serializable" }).catch((e) => {
    if ((e as { code?: string }).code === "P2034") return { status: 409, error: "Another payment was recorded at the same time; refresh and retry" }
    throw e
  })
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status })
  await audit(actorOf(staff), "CREATE", "Payment", result.payment!.id)
  return Response.json({ data: result.payment }, { status: 201 })
}
