// Pure billing math. All amounts are integer cents.

export type LineLike = { quantity: number; unitPriceCents: number }
export type PaymentLike = { amountCents: number }

export function invoiceTotals(lines: LineLike[], payments: PaymentLike[]) {
  const totalCents = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0)
  const paidCents = payments.reduce((s, p) => s + p.amountCents, 0)
  return { totalCents, paidCents, balanceCents: totalCents - paidCents }
}

export const AGING_BUCKETS = ["Current", "1–30", "31–60", "61–90", "90+"] as const
export type AgingBucket = (typeof AGING_BUCKETS)[number]

/** Days past due → bucket. Not yet due (or no due date) is "Current". */
export function agingBucket(dueAt: Date | null, now = new Date()): AgingBucket {
  if (!dueAt || dueAt >= now) return "Current"
  const days = Math.floor((+now - +dueAt) / 86_400_000)
  return days <= 30 ? "1–30" : days <= 60 ? "31–60" : days <= 90 ? "61–90" : "90+"
}

export const formatCents = (c: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100)

/** "INV-2026-00042" from the year and a sequence number. */
export const invoiceNumber = (year: number, seq: number) => `INV-${year}-${String(seq).padStart(5, "0")}`
