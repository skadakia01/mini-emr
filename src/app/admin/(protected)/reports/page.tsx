import { addWeeks, format, startOfMonth, startOfWeek, subDays, subMonths } from "date-fns"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import ColumnChart from "@/components/charts/ColumnChart"
import { formatCents } from "@/lib/billing"

export const dynamic = "force-dynamic"
export const metadata = { title: "Reports" }

export default async function ReportsPage() {
  await requireStaffPage("reports:read")
  const now = new Date()
  const since12w = startOfWeek(subDays(now, 7 * 11), { weekStartsOn: 1 })
  const since6m = startOfMonth(subMonths(now, 5))

  const [patients, newPatients, outcomes, payments, outcomes90, problems] = await Promise.all([
    prisma.patient.count(),
    prisma.patient.count({ where: { createdAt: { gte: subDays(now, 30) } } }),
    prisma.appointmentOutcome.findMany({ where: { status: "COMPLETED", occurrenceAt: { gte: since12w, lte: now } }, select: { occurrenceAt: true } }),
    prisma.payment.findMany({ where: { receivedAt: { gte: since6m } }, select: { amountCents: true, receivedAt: true } }),
    prisma.appointmentOutcome.groupBy({ by: ["status"], where: { occurrenceAt: { gte: subDays(now, 90), lte: now } }, _count: true }),
    prisma.problem.groupBy({ by: ["description", "code"], where: { status: "ACTIVE" }, _count: true, orderBy: { _count: { description: "desc" } }, take: 8 }),
  ])

  const weeks = Array.from({ length: 12 }, (_, i) => addWeeks(since12w, i))
  const visitsPerWeek = weeks.map((w, i) => ({
    label: format(w, "MMM d"),
    value: outcomes.filter((o) => o.occurrenceAt >= w && (i === 11 || o.occurrenceAt < weeks[i + 1])).length,
  }))
  const months = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(now, 5 - i)))
  const revenue = months.map((m) => ({
    label: format(m, "MMM"),
    value: payments.filter((p) => format(p.receivedAt, "yyyy-MM") === format(m, "yyyy-MM")).reduce((s, p) => s + p.amountCents, 0),
  }))
  const c = (s: string) => outcomes90.find((o) => o.status === s)?._count ?? 0
  const attended = c("COMPLETED") + c("NO_SHOW")
  const kpis = [
    ["Patients", String(patients)],
    ["New patients (30d)", String(newPatients)],
    ["Completed visits (90d)", String(c("COMPLETED"))],
    ["No-show rate (90d)", attended ? `${Math.round((c("NO_SHOW") / attended) * 100)}%` : "—"],
    ["Collected (6 mo)", formatCents(revenue.reduce((s, r) => s + r.value, 0))],
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Reports</h1>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map(([k, v]) => (
          <div key={k} className="bg-card border border-border rounded-xl p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{k}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{v}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ColumnChart title="Completed visits per week" data={visitsPerWeek} />
        <ColumnChart title="Payments collected per month" data={revenue} valueFormat="currency" />
      </div>
      <section className="bg-card border border-border rounded-xl shadow-sm">
        <h2 className="px-5 py-4 border-b border-border text-sm font-semibold text-foreground">Most common active conditions</h2>
        {problems.length === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">No active problems recorded.</p> : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-border">
              {problems.map((p) => (
                <tr key={`${p.code}-${p.description}`}>
                  <td className="px-5 py-2.5 font-mono text-xs text-muted-foreground w-20">{p.code ?? "—"}</td>
                  <td className="px-5 py-2.5 text-foreground">{p.description}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums font-semibold">{p._count} patient{p._count === 1 ? "" : "s"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
