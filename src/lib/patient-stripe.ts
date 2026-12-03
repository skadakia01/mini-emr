import { prisma } from "@/lib/prisma"
import { ensureCustomer, listCards } from "@/lib/stripe"

export const customerFor = (p: { id: number; email: string; firstName: string; lastName: string; stripeCustomerId: string | null }) =>
  ensureCustomer(p, (id) => prisma.patient.update({ where: { id: p.id }, data: { stripeCustomerId: id } }))

/** True if the card belongs to this patient's Stripe customer (never trust a pm_ id from the browser). */
export async function ownsCard(customer: string | null, paymentMethodId: string) {
  if (!customer) return false
  return (await listCards(customer)).some((c) => c.id === paymentMethodId)
}
