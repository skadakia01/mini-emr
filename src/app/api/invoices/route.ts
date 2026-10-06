import { NextRequest } from "next/server"
import { addDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { invoiceNumber } from "@/lib/billing"
import { invoiceCreateSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, invoiceCreateSchema)
  if (error) return error
  if (!(await prisma.patient.count({ where: { id: data.patientId } }))) return Response.json({ error: "Patient not found" }, { status: 404 })

  const year = new Date().getFullYear()
  // Sequence = count for the year + 1; the unique constraint catches the rare concurrent collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    const seq = (await prisma.invoice.count({ where: { number: { startsWith: `INV-${year}-` } } })) + 1 + attempt
    try {
      const invoice = await prisma.invoice.create({
        data: {
          number: invoiceNumber(year, seq),
          patientId: data.patientId,
          notes: data.notes,
          createdById: staff.id,
          status: data.issue ? "OPEN" : "DRAFT",
          issuedAt: data.issue ? new Date() : null,
          dueAt: data.dueAt ?? (data.issue ? addDays(new Date(), 30) : null),
          lines: { create: data.lines },
        },
      })
      await audit(actorOf(staff), "CREATE", "Invoice", invoice.id)
      return Response.json({ data: invoice }, { status: 201 })
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e
    }
  }
  return Response.json({ error: "Could not allocate an invoice number, try again" }, { status: 503 })
}
