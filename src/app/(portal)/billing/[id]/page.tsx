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
import { stripeEnabled } from "@/lib/stripe"

export const dynamic = "force-dynamic"
export const metadata = { title: "Statement" }

export default async function PatientInvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const patient = await requirePatient()
  const id = parseId((await params).id)
  const invoice = id
    ? await prisma.invoice.findFirst({
        where: { id, patientId: patient.id, status: { in: ["OPEN", "PAID"] } },
        include: { lines: true, payments: { orderBy: { receivedAt: "asc" } }, patient: { select: { firstName: true, lastName: true, address: true, email: true } } },
      })
    : null
  if (!invoice) notFound()
  const { paid } = await searchParams
  const { balanceCents } = invoiceTotals(invoice.lines, invoice.payments)
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-4">
      <div className="print:hidden flex items-center justify-between">
        <Link href="/billing" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> Billing</Link>
        <PrintButton />
      </div>
      {paid && (
        <p role="status" className="print:hidden rounded-xl border border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 p-4 text-sm text-green-800 dark:text-green-200">
          Thank you! Your payment is being processed. It can take a minute to show up here.
        </p>
      )}
      {invoice.status === "OPEN" && balanceCents >= 50 && stripeEnabled() && !paid && (
        <div className="print:hidden"><PayOnlineButton invoiceId={invoice.id} label={`Pay ${formatCents(balanceCents)} online`} /></div>
      )}
      <InvoiceDocument invoice={invoice} />
    </div>
  )
}
