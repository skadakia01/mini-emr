import { prisma } from "@/lib/prisma"
import { safeEqual } from "@/lib/staff-token"
import { chargePlan } from "@/lib/payments"
import { stripeEnabled } from "@/lib/stripe"

export const dynamic = "force-dynamic"

// Daily: charges every installment that's due. Each charge has its own idempotency key, so a rerun
// (or an overlapping run) never double-charges.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!stripeEnabled()) return Response.json({ skipped: "stripe not configured" })
  const due = await prisma.paymentPlan.findMany({ where: { status: "ACTIVE", nextChargeAt: { lte: new Date() } }, select: { id: true }, take: 500 })
  const results: Record<string, number> = {}
  for (const { id } of due) {
    const r = await chargePlan(id)
    results[r] = (results[r] ?? 0) + 1
  }
  return Response.json({ processed: due.length, results })
}
