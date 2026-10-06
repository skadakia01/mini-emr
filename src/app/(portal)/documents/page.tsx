import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import DocumentList from "@/components/documents/DocumentList"
import DocumentUpload from "@/components/documents/DocumentUpload"

export const dynamic = "force-dynamic"
export const metadata = { title: "Documents" }

export default async function PatientDocumentsPage() {
  const patient = await requirePatient()
  const docs = await prisma.document.findMany({
    where: { patientId: patient.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, filename: true, mimeType: true, size: true, category: true, createdAt: true, uploadedByPatient: true },
  })
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Documents</h1>
        <p className="text-sm text-muted-foreground">Share insurance cards, outside lab reports or referrals with your care team, and download documents they share with you.</p>
      </div>
      <DocumentUpload endpoint="/api/portal/documents" defaultCategory="INSURANCE_CARD" />
      <DocumentList docs={docs} />
    </div>
  )
}
