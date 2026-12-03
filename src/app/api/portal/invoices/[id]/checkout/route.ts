import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseId, rateLimit, tooManyRequests } from "@/lib/api"
import { invoiceTotals } from "@/lib/billing"
import { createCheckoutSession, stripeEnabled } from "@/lib/stripe"

// Starts a Stripe-hosted checkout for the invoice's remaining balance. Card data never touches us.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!stripeEnabled()) return Response.json({ error: "Online payments aren't set up yet. Please call the office." }, { status: 503 })
  if (!(await rateLimit(`checkout:${patient.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const id = parseId((await params).id)
  const inv = id ? await prisma.invoice.findFirst({ where: { id, patientId: patient.id, status: "OPEN" }, include: { lines: true, payments: true } }) : null
  if (!inv) return Response.json({ error: "Invoice not found or already paid" }, { status: 404 })
  const { balanceCents } = invoiceTotals(inv.lines, inv.payments)
  if (balanceCents < 50) return Response.json({ error: "Nothing left to pay" }, { status: 409 }) // Stripe's minimum is $0.50

  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000"
  let session
  try {
    session = await createCheckoutSession({
      invoiceId: inv.id, invoiceNumber: inv.number, amountCents: balanceCents, email: patient.email,
      successUrl: `${base}/billing/${inv.id}?paid=1`, cancelUrl: `${base}/billing/${inv.id}`,
    })
  } catch (e) {
    // Stripe misconfiguration/outage: log for staff, give the patient a clear next step.
    console.error("[stripe] checkout failed:", (e as Error).message)
    return Response.json({ error: "Online payment is temporarily unavailable. Please try again later or call the office." }, { status: 502 })
  }
  await audit(patient.actor, "START_CHECKOUT", "Invoice", inv.id, { amountCents: balanceCents, ...(patient.viaProxy && { forPatientId: patient.id }) })
  return Response.json({ data: { url: session.url } })
}
