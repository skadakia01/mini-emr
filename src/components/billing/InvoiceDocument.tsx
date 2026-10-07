import { format } from "date-fns"
import QRCode from "qrcode"
import { Scissors } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { getSettings, practiceAddress } from "@/lib/settings"
import { formatCents, invoiceTotals } from "@/lib/billing"
import InvoiceStatusBadge from "./InvoiceStatusBadge"

export type FullInvoice = {
  id?: number
  number: string; status: "DRAFT" | "OPEN" | "PAID" | "VOID"; issuedAt: Date | null; dueAt: Date | null; notes: string | null; createdAt?: Date
  patient: { firstName: string; lastName: string; address: string | null; email: string }
  lines: { id: number; code: string | null; description: string; quantity: number; unitPriceCents: number }[]
  payments: { id: number; amountCents: number; method: string; reference: string | null; receivedAt: Date }[]
}

/** Letter-size, print-ready statement with letterhead, summary, line items and a remittance stub. */
export default async function InvoiceDocument({ invoice }: { invoice: FullInvoice }) {
  const settings = await getSettings()
  const hasLogo = !!(await prisma.practiceSettings.findUnique({ where: { id: 1 }, select: { logoMime: true } }))?.logoMime
  const t = invoiceTotals(invoice.lines, invoice.payments)
  const due = invoice.status === "VOID" ? 0 : Math.max(0, t.balanceCents)
  const address = practiceAddress(settings)
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000"
  const payUrl = invoice.id ? `${base}/billing/${invoice.id}` : `${base}/billing`
  const qr = invoice.status === "OPEN" && due > 0 ? await QRCode.toDataURL(payUrl, { margin: 0, width: 96 }) : null
  const serviceDate = invoice.issuedAt ?? invoice.createdAt ?? null

  return (
    <article className="invoice-doc bg-card text-foreground border border-border rounded-2xl shadow-sm overflow-hidden print:shadow-none print:border-0 print:rounded-none">
      <div className="h-2 bg-primary print:h-1.5" aria-hidden />
      <div className="p-6 sm:p-10 space-y-8 print:p-0 print:pt-6 print:space-y-5">
        {/* Letterhead */}
        <header className="grid gap-6 sm:grid-cols-[1fr_auto] print:grid-cols-[1fr_auto] items-start">
          <div className="flex items-start gap-4">
            {hasLogo && (
              // eslint-disable-next-line @next/next/no-img-element -- printed document; next/image adds nothing here
              <img src={`/api/settings/logo?v=${+settings.updatedAt}`} alt={`${settings.name} logo`} className="h-14 max-w-48 object-contain" />
            )}
            <div>
              <p className="text-lg font-bold">{settings.name}</p>
              {address && <p className="text-sm text-muted-foreground">{address}</p>}
              <p className="text-sm text-muted-foreground">{[settings.phone, settings.email, settings.website].filter(Boolean).join(" · ")}</p>
              {settings.taxId && <p className="text-xs text-muted-foreground mt-1">Tax ID {settings.taxId}</p>}
            </div>
          </div>
          <div className="sm:text-right print:text-right">
            <p className="text-2xl font-bold tracking-tight uppercase text-primary">Statement</p>
            <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm sm:justify-end print:justify-end">
              <dt className="text-muted-foreground">Number</dt><dd className="font-mono font-semibold">{invoice.number}</dd>
              {invoice.issuedAt && (<><dt className="text-muted-foreground">Issued</dt><dd>{format(invoice.issuedAt, "MMM d, yyyy")}</dd></>)}
              {invoice.dueAt && invoice.status === "OPEN" && (<><dt className="text-muted-foreground">Due</dt><dd className="font-semibold">{format(invoice.dueAt, "MMM d, yyyy")}</dd></>)}
              <dt className="text-muted-foreground">Status</dt><dd><InvoiceStatusBadge status={invoice.status} /></dd>
            </dl>
          </div>
        </header>

        {/* Bill to + summary */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Bill to</p>
            <p className="font-semibold">{invoice.patient.firstName} {invoice.patient.lastName}</p>
            {invoice.patient.address && <p className="text-sm text-muted-foreground">{invoice.patient.address}</p>}
            <p className="text-sm text-muted-foreground">{invoice.patient.email}</p>
          </div>
          <div className="rounded-xl bg-primary/10 p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">Amount due</p>
              <p className="text-3xl font-bold tabular-nums">{formatCents(due)}</p>
              {invoice.status === "PAID" && <p className="text-sm font-medium text-green-700 dark:text-green-300">Paid in full. Thank you!</p>}
            </div>
            {qr && (
              <div className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
                <img src={qr} alt="Scan to pay online" width={84} height={84} className="rounded bg-white p-1" />
                <p className="text-[10px] text-muted-foreground mt-1">Scan to pay</p>
              </div>
            )}
          </div>
        </div>

        {/* Line items */}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-foreground/80 text-left text-xs uppercase tracking-wide">
              <th className="py-2 pr-2 font-semibold hidden sm:table-cell print:table-cell">Date</th>
              <th className="py-2 pr-2 font-semibold">Code</th>
              <th className="py-2 pr-2 font-semibold">Description</th>
              <th className="py-2 pr-2 font-semibold text-right">Qty</th>
              <th className="py-2 pr-2 font-semibold text-right hidden sm:table-cell print:table-cell">Unit</th>
              <th className="py-2 font-semibold text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((l, i) => (
              <tr key={l.id} className={`border-b border-border ${i % 2 ? "bg-muted/40 print:bg-transparent" : ""}`}>
                <td className="py-2 pr-2 whitespace-nowrap text-muted-foreground hidden sm:table-cell print:table-cell">{serviceDate ? format(serviceDate, "MM/dd/yy") : ""}</td>
                <td className="py-2 pr-2 font-mono text-xs">{l.code ?? "—"}</td>
                <td className="py-2 pr-2">{l.description}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{l.quantity}</td>
                <td className="py-2 pr-2 text-right tabular-nums hidden sm:table-cell print:table-cell">{formatCents(l.unitPriceCents)}</td>
                <td className="py-2 text-right tabular-nums">{formatCents(l.quantity * l.unitPriceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <dl className="ml-auto w-full max-w-sm space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-muted-foreground">Total charges</dt><dd className="tabular-nums">{formatCents(t.totalCents)}</dd></div>
          {invoice.payments.map((p) => (
            <div key={p.id} className="flex justify-between text-muted-foreground">
              <dt>{p.method === "INSURANCE" ? "Insurance payment" : `Payment (${p.method.toLowerCase()})`} · {format(p.receivedAt, "MMM d")}</dt>
              <dd className="tabular-nums">−{formatCents(p.amountCents)}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t-2 border-foreground/80 pt-2 text-base font-bold"><dt>Balance due</dt><dd className="tabular-nums">{formatCents(due)}</dd></div>
        </dl>

        {(invoice.notes || settings.invoiceFooter) && (
          <div className="text-sm text-muted-foreground space-y-1 border-t border-border pt-4">
            {invoice.notes && <p className="whitespace-pre-wrap">{invoice.notes}</p>}
            {settings.invoiceFooter && <p className="whitespace-pre-wrap">{settings.invoiceFooter}</p>}
          </div>
        )}
        {invoice.status === "OPEN" && due > 0 && <p className="text-sm">Pay online at <span className="font-medium">{payUrl}</span>, or return the slip below with a check.</p>}
      </div>

      {/* Remittance stub */}
      {invoice.status === "OPEN" && due > 0 && (
        <div className="border-t-2 border-dashed border-border px-6 sm:px-10 py-6 break-inside-avoid print:px-0 print:mt-6">
          <p className="flex items-center gap-2 text-xs text-muted-foreground mb-4"><Scissors className="w-3.5 h-3.5" /> Please detach and return this portion with your payment</p>
          <div className="grid gap-6 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Make checks payable to</p>
              <p className="font-semibold">{settings.name}</p>
              {address && <p className="text-muted-foreground">{address}</p>}
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">Patient</dt><dd className="font-medium">{invoice.patient.firstName} {invoice.patient.lastName}</dd>
              <dt className="text-muted-foreground">Statement</dt><dd className="font-mono">{invoice.number}</dd>
              <dt className="text-muted-foreground">Amount due</dt><dd className="font-bold tabular-nums">{formatCents(due)}</dd>
              <dt className="text-muted-foreground">Amount enclosed</dt><dd className="border-b border-foreground/60 h-5" />
            </dl>
          </div>
        </div>
      )}
    </article>
  )
}
