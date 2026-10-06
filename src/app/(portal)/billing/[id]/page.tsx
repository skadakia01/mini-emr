import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { parseId } from "@/lib/api"
import InvoiceDocument from "@/components/billing/InvoiceDocument"
import PrintButton from "@/components/portal/PrintButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Statement" }

export default async function PatientInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const patient = await requirePatient()
  const id = parseId((await params).id)
  const invoice = id
    ? await prisma.invoice.findFirst({
        where: { id, patientId: patient.id, status: { in: ["OPEN", "PAID"] } },
        include: { lines: true, payments: { orderBy: { receivedAt: "asc" } }, patient: { select: { firstName: true, lastName: true, address: true, email: true } } },
      })
    : null
  if (!invoice) notFound()
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-4">
      <div className="print:hidden flex items-center justify-between">
        <Link href="/billing" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> Billing</Link>
        <PrintButton />
      </div>
      <InvoiceDocument invoice={invoice} />
    </div>
  )
}
