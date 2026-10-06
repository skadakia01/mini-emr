import { format } from "date-fns"
import { BRAND } from "@/config/brand"
import { formatCents, invoiceTotals } from "@/lib/billing"
import InvoiceStatusBadge from "./InvoiceStatusBadge"

export type FullInvoice = {
  number: string; status: "DRAFT" | "OPEN" | "PAID" | "VOID"; issuedAt: Date | null; dueAt: Date | null; notes: string | null
  patient: { firstName: string; lastName: string; address: string | null; email: string }
  lines: { id: number; code: string | null; description: string; quantity: number; unitPriceCents: number }[]
  payments: { id: number; amountCents: number; method: string; reference: string | null; receivedAt: Date }[]
}

/** Printable invoice / statement used by both staff and patients. */
export default function InvoiceDocument({ invoice }: { invoice: FullInvoice }) {
  const t = invoiceTotals(invoice.lines, invoice.payments)
  return (
    <article className="bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-sm print:shadow-none print:border-0">
      <header className="flex flex-wrap justify-between gap-4 mb-8">
        <div>
          <p className="text-lg font-bold text-foreground">{BRAND.name}</p>
          <p className="text-sm text-muted-foreground">Statement</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-semibold text-foreground">{invoice.number}</p>
          <div className="mt-1"><InvoiceStatusBadge status={invoice.status} /></div>
          {invoice.issuedAt && <p className="text-xs text-muted-foreground mt-1">Issued {format(invoice.issuedAt, "MMM d, yyyy")}</p>}
          {invoice.dueAt && invoice.status === "OPEN" && <p className="text-xs text-muted-foreground">Due {format(invoice.dueAt, "MMM d, yyyy")}</p>}
        </div>
      </header>
      <div className="mb-6 text-sm">
        <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Bill to</p>
        <p className="font-medium text-foreground">{invoice.patient.firstName} {invoice.patient.lastName}</p>
        {invoice.patient.address && <p className="text-muted-foreground">{invoice.patient.address}</p>}
        <p className="text-muted-foreground">{invoice.patient.email}</p>
      </div>
      <table className="w-full text-sm mb-6">
        <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr><th className="py-2 font-semibold">Code</th><th className="py-2 font-semibold">Service</th><th className="py-2 font-semibold text-right">Qty</th><th className="py-2 font-semibold text-right">Price</th><th className="py-2 font-semibold text-right">Amount</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {invoice.lines.map((l) => (
            <tr key={l.id}>
              <td className="py-2 font-mono text-xs text-muted-foreground">{l.code ?? "—"}</td>
              <td className="py-2 text-foreground">{l.description}</td>
              <td className="py-2 text-right tabular-nums">{l.quantity}</td>
              <td className="py-2 text-right tabular-nums">{formatCents(l.unitPriceCents)}</td>
              <td className="py-2 text-right tabular-nums">{formatCents(l.quantity * l.unitPriceCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Total</dt><dd className="tabular-nums">{formatCents(t.totalCents)}</dd></div>
        {invoice.payments.map((p) => (
          <div key={p.id} className="flex justify-between text-muted-foreground">
            <dt>Payment · {p.method.toLowerCase()} · {format(p.receivedAt, "MMM d")}{p.reference ? ` · ${p.reference}` : ""}</dt>
            <dd className="tabular-nums">−{formatCents(p.amountCents)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><dt>Balance due</dt><dd className="tabular-nums">{invoice.status === "VOID" ? formatCents(0) : formatCents(t.balanceCents)}</dd></div>
      </dl>
      {invoice.notes && <p className="mt-6 text-sm text-muted-foreground whitespace-pre-wrap">{invoice.notes}</p>}
    </article>
  )
}
