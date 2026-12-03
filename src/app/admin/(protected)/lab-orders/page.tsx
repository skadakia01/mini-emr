import Link from "next/link"
import { differenceInDays, format } from "date-fns"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import { LAB_OVERDUE_DAYS, ORDER_STATUS } from "@/config/lab-tests"

export const dynamic = "force-dynamic"
export const metadata = { title: "Lab orders" }

export default async function LabOrdersPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireStaffPage("clinical:read")
  const view = (await searchParams).view === "done" ? "done" : "open"
  const now = new Date()
  const orders = await prisma.labOrder.findMany({
    where: view === "open" ? { status: { in: ["ORDERED", "COLLECTED"] } } : { status: { in: ["RESULTED", "CANCELLED"] } },
    include: { patient: { select: { id: true, firstName: true, lastName: true } }, orderedBy: { select: { name: true } } },
    orderBy: view === "open" ? [{ stat: "desc" }, { createdAt: "asc" }] : [{ updatedAt: "desc" }],
    take: 200,
  })
  const overdue = orders.filter((o) => view === "open" && differenceInDays(now, o.createdAt) > LAB_OVERDUE_DAYS).length
  const tab = (v: string) => `px-3 py-1.5 rounded-lg text-sm font-medium ${view === v ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Lab orders</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Every test ordered and not yet resulted, STAT first. Orders open longer than {LAB_OVERDUE_DAYS} days are flagged so nothing falls through the cracks.
          Enter results from the patient&apos;s Labs tab and link them to the order.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <nav className="inline-flex rounded-xl bg-muted p-1">
          <Link href="/admin/lab-orders" className={tab("open")}>Open ({view === "open" ? orders.length : "…"})</Link>
          <Link href="/admin/lab-orders?view=done" className={tab("done")}>Completed</Link>
        </nav>
        {overdue > 0 && <span className="text-sm font-medium text-red-600 dark:text-red-400">{overdue} overdue</span>}
      </div>
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
        {orders.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">{view === "open" ? "No open lab orders." : "No completed orders yet."}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Tests</th>
                <th className="px-4 py-3 font-semibold">Ordered</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => {
                const late = view === "open" && differenceInDays(now, o.createdAt) > LAB_OVERDUE_DAYS
                return (
                  <tr key={o.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3 whitespace-nowrap"><Link href={`/admin/patients/${o.patient.id}`} className="text-primary hover:underline">{o.patient.firstName} {o.patient.lastName}</Link></td>
                    <td className="px-4 py-3">
                      {o.stat && <span className="mr-2 rounded-full bg-red-50 dark:bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">STAT</span>}
                      {o.tests.join(", ")}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {format(o.createdAt, "MMM d, yyyy")} · {o.orderedBy.name}
                      {late && <span className="ml-1 font-medium text-red-600 dark:text-red-400">· {differenceInDays(now, o.createdAt)} days</span>}
                    </td>
                    <td className="px-4 py-3"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ORDER_STATUS[o.status].cls}`}>{ORDER_STATUS[o.status].label}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
