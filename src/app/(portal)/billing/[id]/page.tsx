import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { parseId } from "@/lib/api"
import InvoiceDocument from "@/components/billing/InvoiceDocument"
import PrintButton from "@/components/portal/PrintButton"
import PayOnlineButton from "@/components/billing/PayOnlineButton"
import { formatCents, invoiceTotals } from "@/lib/billing"
import { format } from "date-fns"
import { listCards, stripeEnabled } from "@/lib/stripe"
import SavedCardPayment from "@/components/billing/SavedCardPayment"
import { MIN_INSTALLMENT_CENTS } from "@/lib/payments"

export const dynamic = "force-dynamic"
export const metadata = { title: "Statement" }

export default async function PatientInvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const patient = await requirePatient()
  const id = parseId((await params).id)
  const invoice = id
    ? await prisma.invoice.findFirst({
        where: { id, patientId: patient.id, status: { in: ["OPEN", "PAID"] } },
        include: { lines: true, plan: true, payments: { orderBy: { receivedAt: "asc" } }, patient: { select: { firstName: true, lastName: true, address: true, email: true } } },
      })
    : null
  if (!invoice) notFound()
  const { paid } = await searchParams
  const { balanceCents } = invoiceTotals(invoice.lines, invoice.payments)
  const cards = stripeEnabled() && patient.stripeCustomerId && invoice.status === "OPEN" ? await listCards(patient.stripeCustomerId).catch(() => []) : []
  return (
    <div className="max-w-3xl space-y-4">
      <div className="print:hidden flex items-center justify-between">
        <Link href="/billing" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> Billing</Link>
        <PrintButton />
      </div>
      {paid && (
        <p role="status" className="print:hidden rounded-xl border border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 p-4 text-sm text-green-800 dark:text-green-200">
          Thank you! Your payment is being processed. It can take a minute to show up here.
        </p>
      )}
      {invoice.plan?.status === "ACTIVE" && (
        <p className="print:hidden rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 p-4 text-sm text-blue-900 dark:text-blue-200">
          Payment plan: {formatCents(invoice.plan.installmentCents)} every month. Next payment {format(invoice.plan.nextChargeAt, "MMMM d, yyyy")}.
        </p>
      )}
      {invoice.status === "OPEN" && balanceCents >= 50 && stripeEnabled() && !paid && invoice.plan?.status !== "ACTIVE" && (
        <div className="print:hidden space-y-3">
          <PayOnlineButton invoiceId={invoice.id} label={`Pay ${formatCents(balanceCents)} online`} />
          {cards.length > 0 && <SavedCardPayment invoiceId={invoice.id} balanceCents={balanceCents} cards={cards} minInstallmentCents={MIN_INSTALLMENT_CENTS} />}
        </div>
      )}
      <InvoiceDocument invoice={invoice} />
    </div>
  )
}
