import Link from "next/link"
import { startOfMonth } from "date-fns"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import { AGING_BUCKETS, agingBucket, formatCents, invoiceTotals } from "@/lib/billing"
import InvoiceTable from "@/components/billing/InvoiceTable"
import { CLAIM_STYLE } from "@/components/billing/ClaimsPanel"

export const dynamic = "force-dynamic"
export const metadata = { title: "Billing" }

const FILTERS = ["OPEN", "DRAFT", "PAID", "VOID"] as const

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaffPage("billing:read")
  const sp = await searchParams
  const status = (FILTERS as readonly string[]).includes(sp.status ?? "") ? (sp.status as (typeof FILTERS)[number]) : "OPEN"
  const now = new Date()

  const [open, list, collected, claims] = await Promise.all([
    prisma.invoice.findMany({ where: { status: "OPEN" }, include: { lines: true, payments: true } }),
    prisma.invoice.findMany({
      where: { status },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { lines: true, payments: true, patient: { select: { firstName: true, lastName: true } } },
    }),
    prisma.payment.aggregate({ _sum: { amountCents: true }, where: { receivedAt: { gte: startOfMonth(now) } } }),
    prisma.claim.findMany({
      where: { status: { in: ["DRAFT", "SUBMITTED", "ACCEPTED", "REJECTED"] } },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { policy: { select: { payerName: true } }, invoice: { select: { id: true, number: true, patient: { select: { firstName: true, lastName: true } } } } },
    }),
  ])

  const aging = Object.fromEntries(AGING_BUCKETS.map((b) => [b, 0])) as Record<(typeof AGING_BUCKETS)[number], number>
  let outstanding = 0
  for (const inv of open) {
    const { balanceCents } = invoiceTotals(inv.lines, inv.payments)
    outstanding += balanceCents
    aging[agingBucket(inv.dueAt, now)] += balanceCents
  }
  const tab = (on: boolean) => `px-3 py-1.5 rounded-lg text-sm font-medium ${on ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Billing</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[["Collected this month", formatCents(collected._sum.amountCents ?? 0)], ["Outstanding", formatCents(outstanding)], ["Open invoices", String(open.length)]].map(([k, v]) => (
          <div key={k} className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{k}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">{v}</p>
          </div>
        ))}
      </div>
      <section className="bg-card border border-border rounded-xl p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-foreground mb-3">Accounts receivable aging (days past due)</h2>
        <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {AGING_BUCKETS.map((b) => (
            <div key={b} className="rounded-lg bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">{b}</dt>
              <dd className={`text-lg font-semibold tabular-nums ${b === "90+" && aging[b] > 0 ? "text-red-700 dark:text-red-300" : "text-foreground"}`}>{formatCents(aging[b])}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="bg-card border border-border rounded-xl shadow-sm">
        <h2 className="px-5 py-4 border-b border-border text-sm font-semibold">Claims in progress</h2>
        {claims.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">No open claims. File one from an invoice.</p> : (
          <ul className="divide-y divide-border">
            {claims.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/billing/${c.invoice.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm hover:bg-muted/50">
                  <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${CLAIM_STYLE[c.status]}`}>{c.status.charAt(0) + c.status.slice(1).toLowerCase()}</span>
                  <span className="font-medium">{c.invoice.patient.firstName} {c.invoice.patient.lastName}</span>
                  <span className="text-muted-foreground">{c.policy.payerName}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{c.invoice.number}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl bg-muted p-1">
          {FILTERS.map((f) => <Link key={f} href={`/admin/billing?status=${f}`} className={tab(status === f)}>{f.charAt(0) + f.slice(1).toLowerCase()}</Link>)}
        </div>
        <p className="text-sm text-muted-foreground">Create invoices from a patient&apos;s <strong>Billing</strong> tab.</p>
      </div>
      <InvoiceTable invoices={list} hrefBase="/admin/billing" showPatient />
    </div>
  )
}
