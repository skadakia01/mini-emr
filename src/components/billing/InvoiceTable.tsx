import Link from "next/link"
import { format } from "date-fns"
import { formatCents, invoiceTotals, type LineLike, type PaymentLike } from "@/lib/billing"
import InvoiceStatusBadge from "./InvoiceStatusBadge"

export type InvoiceRow = {
  id: number; number: string; status: "DRAFT" | "OPEN" | "PAID" | "VOID"; issuedAt: Date | null; dueAt: Date | null; createdAt: Date
  lines: LineLike[]; payments: PaymentLike[]; patient?: { firstName: string; lastName: string }
}

export default function InvoiceTable({ invoices, hrefBase, showPatient = false }: { invoices: InvoiceRow[]; hrefBase: string; showPatient?: boolean }) {
  if (invoices.length === 0) return <p className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground">No invoices.</p>
  return (
    <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Invoice</th>
            {showPatient && <th className="px-4 py-2.5 font-semibold">Patient</th>}
            <th className="px-4 py-2.5 font-semibold">Date</th>
            <th className="px-4 py-2.5 font-semibold">Status</th>
            <th className="px-4 py-2.5 font-semibold text-right">Total</th>
            <th className="px-4 py-2.5 font-semibold text-right">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {invoices.map((inv) => {
            const t = invoiceTotals(inv.lines, inv.payments)
            return (
              <tr key={inv.id} className="hover:bg-muted/50">
                <td className="px-4 py-2.5 whitespace-nowrap"><Link href={`${hrefBase}/${inv.id}`} className="font-medium text-foreground hover:underline font-mono text-xs">{inv.number}</Link></td>
                {showPatient && <td className="px-4 py-2.5 text-foreground/80">{inv.patient?.firstName} {inv.patient?.lastName}</td>}
                <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{format(inv.issuedAt ?? inv.createdAt, "MMM d, yyyy")}</td>
                <td className="px-4 py-2.5"><InvoiceStatusBadge status={inv.status} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatCents(t.totalCents)}</td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${inv.status === "OPEN" && t.balanceCents > 0 ? "text-foreground" : "text-muted-foreground"}`}>
                  {inv.status === "VOID" ? "—" : formatCents(t.balanceCents)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
