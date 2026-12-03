import { NextRequest } from "next/server"
import { addDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { createNumberedInvoice } from "@/lib/invoices"
import { invoiceCreateSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, invoiceCreateSchema)
  if (error) return error
  if (!(await prisma.patient.count({ where: { id: data.patientId } }))) return Response.json({ error: "Patient not found" }, { status: 404 })

  const invoice = await createNumberedInvoice({
    patientId: data.patientId,
    notes: data.notes,
    createdById: staff.id,
    status: data.issue ? "OPEN" : "DRAFT",
    issuedAt: data.issue ? new Date() : null,
    dueAt: data.dueAt ?? (data.issue ? addDays(new Date(), 30) : null),
    lines: { create: data.lines },
  })
  if (invoice) {
    await audit(actorOf(staff), "CREATE", "Invoice", invoice.id)
    return Response.json({ data: invoice }, { status: 201 })
  }
  return Response.json({ error: "Could not allocate an invoice number, try again" }, { status: 503 })
}
