import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody } from "@/lib/api"
import { checkInSchema } from "@/lib/validation"
import { checkInContext, checkInOpen } from "@/lib/checkin"
import { getSettings } from "@/lib/settings"
import { createNumberedInvoice } from "@/lib/invoices"

export async function POST(request: Request) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { data, error } = await parseBody(request, checkInSchema)
  if (error) return error

  const ctx = await checkInContext(patient.id, data.appointmentId, data.occurrenceAt)
  if (!ctx) return Response.json({ error: "Visit not found" }, { status: 404 })
  if (ctx.done) return Response.json({ data: { id: ctx.done.id, copayInvoiceId: ctx.done.copayInvoiceId } })
  if (!checkInOpen(ctx.occurrenceAt)) return Response.json({ error: "Online check-in isn't open for this visit." }, { status: 409 })
  if (ctx.due.length) return Response.json({ error: `Please complete: ${ctx.due.map((d) => d.def.title).join(", ")}` }, { status: 409 })

  // Copay as an open invoice the patient can pay online now or at the desk.
  const { copayCents } = await getSettings()
  const invoice = copayCents > 0
    ? await createNumberedInvoice({
        patientId: patient.id, createdById: 0, status: "OPEN", issuedAt: new Date(), dueAt: ctx.occurrenceAt,
        notes: "Copay collected at online check-in", lines: { create: [{ description: "Visit copay", quantity: 1, unitPriceCents: copayCents }] },
      })
    : null

  try {
    const row = await prisma.checkIn.create({
      data: {
        appointmentId: ctx.appt.id, occurrenceAt: ctx.occurrenceAt, detailsConfirmed: true,
        insuranceConfirmed: data.insuranceConfirmed && ctx.policies.length > 0, copayInvoiceId: invoice?.id,
      },
    })
    await audit(patient.actor, "CHECK_IN", "Appointment", ctx.appt.id, { occurrenceAt: ctx.occurrenceAt.toISOString(), ...(patient.viaProxy && { forPatientId: patient.id }) })
    return Response.json({ data: { id: row.id, copayInvoiceId: invoice?.id ?? null } }, { status: 201 })
  } catch (e) {
    // Double submit: the unique (appointment, occurrence) row already exists. Drop the extra invoice.
    if ((e as { code?: string }).code === "P2002") {
      if (invoice) await prisma.invoice.delete({ where: { id: invoice.id } })
      return Response.json({ data: { duplicate: true } })
    }
    throw e
  }
}
