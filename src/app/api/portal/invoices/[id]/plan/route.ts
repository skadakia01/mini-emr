import { addDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, parseId, rateLimit, tooManyRequests } from "@/lib/api"
import { invoiceTotals } from "@/lib/billing"
import { paymentPlanSchema } from "@/lib/validation"
import { stripeEnabled } from "@/lib/stripe"
import { ownsCard } from "@/lib/patient-stripe"
import { MIN_INSTALLMENT_CENTS, chargePlan } from "@/lib/payments"

// Splits the balance into monthly installments on a saved card. The first is charged right away.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!stripeEnabled()) return Response.json({ error: "Online payments aren't set up yet." }, { status: 503 })
  if (!(await rateLimit(`plan:${patient.id}`, 5, 60 * 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, paymentPlanSchema)
  if (error) return error
  const id = parseId((await params).id)
  const inv = id ? await prisma.invoice.findFirst({ where: { id, patientId: patient.id, status: "OPEN" }, include: { lines: true, payments: true, plan: true } }) : null
  if (!inv) return Response.json({ error: "Invoice not found or already paid" }, { status: 404 })
  if (inv.plan && inv.plan.status === "ACTIVE") return Response.json({ error: "This statement already has a payment plan" }, { status: 409 })
  const { balanceCents } = invoiceTotals(inv.lines, inv.payments)
  const installmentCents = Math.ceil(balanceCents / data.installments)
  if (installmentCents < MIN_INSTALLMENT_CENTS) return Response.json({ error: "Each payment must be at least $10. Choose fewer payments." }, { status: 400 })
  if (!(await ownsCard(patient.stripeCustomerId, data.paymentMethodId))) return Response.json({ error: "Card not found" }, { status: 404 })

  const plan = await prisma.paymentPlan.upsert({
    where: { invoiceId: inv.id },
    create: { invoiceId: inv.id, patientId: patient.id, installmentCents, intervalDays: 30, nextChargeAt: new Date(), paymentMethodId: data.paymentMethodId },
    update: { installmentCents, nextChargeAt: new Date(), paymentMethodId: data.paymentMethodId, status: "ACTIVE", failures: 0 },
  })
  await audit(patient.actor, "CREATE_PAYMENT_PLAN", "Invoice", inv.id, { installments: data.installments, installmentCents })
  const first = await chargePlan(plan.id)
  if (first === "retry" || first === "failed") {
    await prisma.paymentPlan.update({ where: { id: plan.id }, data: { status: "CANCELLED" } })
    return Response.json({ error: "The first payment was declined, so the plan wasn't started. Try another card." }, { status: 402 })
  }
  return Response.json({ data: { planId: plan.id, installmentCents, nextChargeAt: addDays(new Date(), 30) } }, { status: 201 })
}
