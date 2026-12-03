import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { formatCents, invoiceTotals } from "@/lib/billing"
import InvoiceTable from "@/components/billing/InvoiceTable"
import InsuranceList from "@/components/billing/InsuranceList"
import InsuranceForm from "@/components/billing/InsuranceForm"
import { listCards, stripeEnabled } from "@/lib/stripe"
import SavedCards from "@/components/billing/SavedCards"

export const dynamic = "force-dynamic"
export const metadata = { title: "Billing" }

export default async function PatientBillingPage({ searchParams }: { searchParams: Promise<{ card?: string }> }) {
  const patient = await requirePatient()
  const cards = stripeEnabled() && patient.stripeCustomerId ? await listCards(patient.stripeCustomerId).catch(() => []) : []
  const { card } = await searchParams
  const [invoices, policies] = await Promise.all([
    // Drafts are internal; patients see issued invoices only.
    prisma.invoice.findMany({ where: { patientId: patient.id, status: { in: ["OPEN", "PAID"] } }, orderBy: { createdAt: "desc" }, include: { lines: true, payments: true } }),
    prisma.insurancePolicy.findMany({ where: { patientId: patient.id }, orderBy: { isPrimary: "desc" } }),
  ])
  const due = invoices.filter((i) => i.status === "OPEN").reduce((s, i) => s + invoiceTotals(i.lines, i.payments).balanceCents, 0)
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Billing & insurance</h1>
      <section className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <p className="text-sm text-muted-foreground">Balance due</p>
        <p className="text-4xl font-bold tabular-nums text-foreground mt-1">{formatCents(due)}</p>
        <p className="text-xs text-muted-foreground mt-2">
          {stripeEnabled() ? "Open a statement below to pay online by card, or pay at your next visit." : "To pay, call the office or pay at your next visit."}
        </p>
      </section>
      {card === "added" && <p role="status" className="rounded-xl border border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 p-4 text-sm text-green-800 dark:text-green-200">Your card was saved. It can take a moment to appear.</p>}
      {stripeEnabled() && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Saved cards</h2>
          <SavedCards cards={cards} />
          <p className="text-xs text-muted-foreground">Cards are stored by Stripe, never on our servers.</p>
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Statements</h2>
        <InvoiceTable invoices={invoices} hrefBase="/billing" />
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Insurance</h2>
          <InsuranceForm endpoint="/api/portal/insurance" />
        </div>
        <InsuranceList policies={policies} />
        <p className="text-xs text-muted-foreground">Tip: upload photos of your card under <a href="/documents" className="underline">Documents</a> so the front desk can verify it.</p>
      </section>
    </div>
  )
}
