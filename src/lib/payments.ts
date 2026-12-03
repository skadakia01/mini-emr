import { addDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { invoiceTotals } from "@/lib/billing"
import { appendAudit } from "@/lib/audit-chain"
import { chargeSavedCard } from "@/lib/stripe"
import { notifyPatient } from "@/lib/notify"
import { createSystemTask } from "@/lib/tasks"

/** Records a Stripe payment once (idempotent on the PaymentIntent id) and closes the invoice when paid off. */
export async function recordStripePayment(invoiceId: number, amountCents: number, paymentIntentId: string) {
  return prisma.$transaction(async (tx) => {
    if (await tx.payment.findUnique({ where: { stripePaymentIntentId: paymentIntentId } })) return null
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { lines: true, payments: true } })
    if (!inv) return null
    await tx.payment.create({ data: { invoiceId, amountCents, method: "CARD", reference: `stripe:${paymentIntentId}`, recordedById: 0, stripePaymentIntentId: paymentIntentId } })
    const { balanceCents } = invoiceTotals(inv.lines, [...inv.payments, { amountCents }])
    if (balanceCents <= 0 && inv.status === "OPEN") await tx.invoice.update({ where: { id: invoiceId }, data: { status: "PAID" } })
    return { patientId: inv.patientId, balanceCents }
  }, { isolationLevel: "Serializable" })
}

export const MIN_INSTALLMENT_CENTS = 10_00
export const PLAN_MAX_FAILURES = 3

/** Charges one installment of a plan that's due. Safe to re-run: the idempotency key is per due date. */
export async function chargePlan(planId: number, now = new Date()) {
  const plan = await prisma.paymentPlan.findUnique({
    where: { id: planId },
    include: { invoice: { include: { lines: true, payments: true } }, patient: { select: { stripeCustomerId: true } } },
  })
  if (!plan || plan.status !== "ACTIVE" || plan.nextChargeAt > now) return "skipped"
  const { balanceCents } = invoiceTotals(plan.invoice.lines, plan.invoice.payments)
  if (balanceCents <= 0 || plan.invoice.status !== "OPEN") {
    await prisma.paymentPlan.update({ where: { id: plan.id }, data: { status: "COMPLETED" } })
    return "completed"
  }
  const amount = Math.min(plan.installmentCents, balanceCents)
  try {
    const pi = await chargeSavedCard({
      customer: plan.patient.stripeCustomerId!, paymentMethodId: plan.paymentMethodId, amountCents: amount, invoiceId: plan.invoiceId,
      invoiceNumber: plan.invoice.number, source: "plan", idempotencyKey: `plan-${plan.id}-${plan.nextChargeAt.toISOString()}`,
    })
    if (pi.status !== "succeeded") throw new Error(`Payment ${pi.status}`)
    const rec = await recordStripePayment(plan.invoiceId, pi.amount_received, pi.id)
    const done = (rec?.balanceCents ?? balanceCents - amount) <= 0
    await prisma.paymentPlan.update({ where: { id: plan.id }, data: { failures: 0, status: done ? "COMPLETED" : "ACTIVE", nextChargeAt: addDays(plan.nextChargeAt, plan.intervalDays) } })
    await appendAudit({ actor: "system", action: "PLAN_CHARGED", entity: "Invoice", entityId: plan.invoiceId, ip: null, userAgent: "payment-plans", details: { amountCents: amount } })
    await notifyPatient(plan.patientId, { push: { title: "Payment received", body: "Your scheduled payment went through. Thank you.", url: `/billing/${plan.invoiceId}` } })
    return done ? "completed" : "charged"
  } catch (e) {
    const failures = plan.failures + 1
    const failed = failures >= PLAN_MAX_FAILURES
    await prisma.paymentPlan.update({ where: { id: plan.id }, data: { failures, status: failed ? "FAILED" : "ACTIVE", nextChargeAt: addDays(now, 3) } })
    await appendAudit({ actor: "system", action: "PLAN_CHARGE_FAILED", entity: "Invoice", entityId: plan.invoiceId, ip: null, userAgent: "payment-plans", details: { reason: (e as Error).message, failures } })
    await notifyPatient(plan.patientId, {
      push: { title: "Payment didn't go through", body: "We couldn't charge your card for your payment plan. Please update it.", url: `/billing/${plan.invoiceId}` },
      email: { subject: "Your scheduled payment didn't go through", text: `We couldn't charge your saved card for your payment plan${failed ? ", and the plan has been paused" : "; we'll try again in 3 days"}. Please sign in to update your card or pay another way.` },
    })
    if (failed) {
      await createSystemTask({ title: `Payment plan failed (${plan.invoice.number})`, details: `Card declined ${failures} times: ${(e as Error).message}`, patientId: plan.patientId, assigneeRole: "BILLER", source: `plan:${plan.id}` })
    }
    return failed ? "failed" : "retry"
  }
}
