import { prisma } from "@/lib/prisma"
import { verifyStripeSignature } from "@/lib/stripe"
import { invoiceTotals } from "@/lib/billing"
import { appendAudit } from "@/lib/audit-chain"
import { notifyPatient } from "@/lib/notify"
import { recordStripePayment } from "@/lib/payments"

type Session = { id: string; payment_status: string; amount_total: number; metadata?: { invoice_id?: string } }

// Stripe → us. Signature-verified over the raw body; idempotent on the Checkout Session id,
// so Stripe's automatic retries never double-post a payment.
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  const raw = await request.text()
  if (!secret || !verifyStripeSignature(raw, request.headers.get("stripe-signature"), secret)) {
    return Response.json({ error: "Invalid signature" }, { status: 400 })
  }
  const event = JSON.parse(raw) as { type: string; data: { object: Session } }
  // Saved-card and plan charges are recorded when made; this catches any that finish asynchronously.
  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object as unknown as { id: string; amount_received: number; metadata?: { invoice_id?: string; source?: string } }
    if (pi.metadata?.source === "saved_card" || pi.metadata?.source === "plan") {
      const rec = await recordStripePayment(Number(pi.metadata.invoice_id), pi.amount_received, pi.id)
      if (rec) await appendAudit({ actor: "stripe", action: "PAYMENT_RECEIVED", entity: "Invoice", entityId: Number(pi.metadata.invoice_id), ip: null, userAgent: "stripe-webhook", details: { amountCents: pi.amount_received } })
    }
    return Response.json({ received: true })
  }
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return Response.json({ received: true })
  }
  const s = event.data.object
  const invoiceId = Number(s.metadata?.invoice_id)
  if (s.payment_status !== "paid" || !invoiceId) return Response.json({ received: true })

  const result = await prisma.$transaction(async (tx) => {
    if (await tx.payment.findUnique({ where: { stripeSessionId: s.id } })) return "duplicate"
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { lines: true, payments: true } })
    if (!inv) return "missing"
    // Money already moved at Stripe: always record it; flag (don't drop) any overpayment for a refund.
    await tx.payment.create({ data: { invoiceId, amountCents: s.amount_total, method: "CARD", reference: `stripe:${s.id}`, recordedById: 0, stripeSessionId: s.id } })
    const { balanceCents } = invoiceTotals(inv.lines, [...inv.payments, { amountCents: s.amount_total }])
    if (balanceCents <= 0 && inv.status === "OPEN") await tx.invoice.update({ where: { id: invoiceId }, data: { status: "PAID" } })
    return { patientId: inv.patientId, overpaid: balanceCents < 0 ? -balanceCents : 0 }
  }, { isolationLevel: "Serializable" })

  if (typeof result === "object") {
    await appendAudit({ actor: "stripe", action: "PAYMENT_RECEIVED", entity: "Invoice", entityId: invoiceId, ip: null, userAgent: "stripe-webhook", details: { amountCents: s.amount_total, overpaidCents: result.overpaid } })
    await notifyPatient(result.patientId, { push: { title: "Payment received", body: "Thank you, your payment was received.", url: "/billing" } })
  }
  return Response.json({ received: true })
}
