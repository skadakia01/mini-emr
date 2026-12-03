import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, parseId, rateLimit, tooManyRequests } from "@/lib/api"
import { invoiceTotals } from "@/lib/billing"
import { savedCardPaySchema } from "@/lib/validation"
import { chargeSavedCard, stripeEnabled } from "@/lib/stripe"
import { ownsCard } from "@/lib/patient-stripe"
import { recordStripePayment } from "@/lib/payments"

// Pay the full balance with a saved card, without leaving the portal.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!stripeEnabled()) return Response.json({ error: "Online payments aren't set up yet." }, { status: 503 })
  if (!(await rateLimit(`pay-saved:${patient.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, savedCardPaySchema)
  if (error) return error
  const id = parseId((await params).id)
  const inv = id ? await prisma.invoice.findFirst({ where: { id, patientId: patient.id, status: "OPEN" }, include: { lines: true, payments: true } }) : null
  if (!inv) return Response.json({ error: "Invoice not found or already paid" }, { status: 404 })
  const { balanceCents } = invoiceTotals(inv.lines, inv.payments)
  if (balanceCents < 50) return Response.json({ error: "Nothing left to pay" }, { status: 409 })
  if (!(await ownsCard(patient.stripeCustomerId, data.paymentMethodId))) return Response.json({ error: "Card not found" }, { status: 404 })

  try {
    const pi = await chargeSavedCard({
      customer: patient.stripeCustomerId!, paymentMethodId: data.paymentMethodId, amountCents: balanceCents, invoiceId: inv.id, invoiceNumber: inv.number,
      source: "saved_card", idempotencyKey: `saved-${inv.id}-${balanceCents}-${inv.payments.length}`,
    })
    if (pi.status !== "succeeded") return Response.json({ error: "Your bank needs extra verification. Please use \"Pay online\" instead." }, { status: 402 })
    await recordStripePayment(inv.id, pi.amount_received, pi.id)
    await audit(patient.actor, "PAY_SAVED_CARD", "Invoice", inv.id, { amountCents: pi.amount_received })
    return Response.json({ data: { paid: pi.amount_received } })
  } catch (e) {
    return Response.json({ error: (e as Error).message || "The card was declined." }, { status: 402 })
  }
}
