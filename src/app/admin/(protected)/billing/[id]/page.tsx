import Link from "next/link"
import { format } from "date-fns"
import CancelPlanButton from "@/components/billing/CancelPlanButton"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { parseId } from "@/lib/api"
import { formatCents, invoiceTotals } from "@/lib/billing"
import InvoiceDocument from "@/components/billing/InvoiceDocument"
import InvoiceActions from "@/components/billing/InvoiceActions"
import ClaimsPanel from "@/components/billing/ClaimsPanel"

export const dynamic = "force-dynamic"
export const metadata = { title: "Invoice" }

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffPage("billing:read")
  const id = parseId((await params).id)
  const invoice = id
    ? await prisma.invoice.findUnique({
        where: { id },
        include: { lines: true, plan: true, payments: { orderBy: { receivedAt: "asc" } }, patient: { select: { id: true, firstName: true, lastName: true, address: true, email: true } } },
      })
    : null
  if (!invoice) notFound()
  const { balanceCents } = invoiceTotals(invoice.lines, invoice.payments)
  const [claims, policies, problems] = await Promise.all([
    prisma.claim.findMany({ where: { invoiceId: invoice.id }, orderBy: { createdAt: "desc" }, include: { policy: { select: { payerName: true, memberId: true } } } }),
    prisma.insurancePolicy.findMany({ where: { patientId: invoice.patient.id, active: true }, orderBy: { isPrimary: "desc" }, select: { id: true, payerName: true, memberId: true, payerId: true } }),
    prisma.problem.findMany({ where: { patientId: invoice.patient.id, status: "ACTIVE", code: { not: null } }, select: { code: true }, take: 4 }),
  ])
  return (
    <div className="max-w-3xl space-y-6">
      <div className="print:hidden flex items-center gap-4">
        <Link href="/admin/billing" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> Billing</Link>
        <Link href={`/admin/patients/${invoice.patient.id}`} className="text-sm text-muted-foreground hover:text-foreground">Patient chart →</Link>
      </div>
      {invoice.plan && invoice.plan.status !== "CANCELLED" && (
        <div className="print:hidden flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm">
          <span className="font-medium">Payment plan: {invoice.plan.status.toLowerCase()}</span>
          <span className="text-muted-foreground">{formatCents(invoice.plan.installmentCents)} every {invoice.plan.intervalDays} days · next {format(invoice.plan.nextChargeAt, "MMM d, yyyy")}{invoice.plan.failures > 0 && ` · ${invoice.plan.failures} failed attempt(s)`}</span>
          {can(staff.role, "billing:write") && (invoice.plan.status === "ACTIVE" || invoice.plan.status === "FAILED") && <span className="ml-auto"><CancelPlanButton invoiceId={invoice.id} /></span>}
        </div>
      )}
      <InvoiceDocument invoice={invoice} />
      {can(staff.role, "billing:write") && <InvoiceActions id={invoice.id} status={invoice.status} balanceCents={balanceCents} />}
      {invoice.status !== "DRAFT" && invoice.status !== "VOID" && (
        <ClaimsPanel invoiceId={invoice.id} claims={claims} policies={policies} suggestedDx={problems.map((p) => p.code!)} canWrite={can(staff.role, "billing:write")} />
      )}
    </div>
  )
}
