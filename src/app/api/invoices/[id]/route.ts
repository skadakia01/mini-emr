import { NextRequest } from "next/server"
import { addDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { invoiceActionSchema } from "@/lib/validation"

// Draft → Open (issue) and Draft/Open → Void. Paid is reached only by payments.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, invoiceActionSchema)
  if (error) return error

  const { count } = id
    ? data.action === "issue"
      ? await prisma.invoice.updateMany({ where: { id, status: "DRAFT" }, data: { status: "OPEN", issuedAt: new Date(), dueAt: addDays(new Date(), 30) } })
      : await prisma.invoice.updateMany({ where: { id, status: { in: ["DRAFT", "OPEN"] }, payments: { none: {} } }, data: { status: "VOID" } })
    : { count: 0 }
  if (!count) {
    return Response.json(
      { error: data.action === "void" ? "Only unpaid draft or open invoices can be voided" : "Only drafts can be issued" },
      { status: 409 },
    )
  }
  await audit(actorOf(staff), data.action.toUpperCase(), "Invoice", id)
  return Response.json({ ok: true })
}
