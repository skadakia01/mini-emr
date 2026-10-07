import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { parseId } from "@/lib/api"
import { invoiceTotals } from "@/lib/billing"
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
        include: { lines: true, payments: { orderBy: { receivedAt: "asc" } }, patient: { select: { id: true, firstName: true, lastName: true, address: true, email: true } } },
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
      <InvoiceDocument invoice={invoice} />
      {can(staff.role, "billing:write") && <InvoiceActions id={invoice.id} status={invoice.status} balanceCents={balanceCents} />}
      {invoice.status !== "DRAFT" && invoice.status !== "VOID" && (
        <ClaimsPanel invoiceId={invoice.id} claims={claims} policies={policies} suggestedDx={problems.map((p) => p.code!)} canWrite={can(staff.role, "billing:write")} />
      )}
    </div>
  )
}
