import { getPatientFromSession } from "@/lib/auth-guard"
import { prisma } from "@/lib/prisma"
import PortalShell from "@/components/portal/PortalShell"

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const patient = await getPatientFromSession()
  if (!patient) return <div className="min-h-screen bg-background print:bg-white print:min-h-0">{children}</div>

  const unread = await prisma.messageThread.count({ where: { patientId: patient.id, unreadByPatient: true } })
  return <PortalShell firstName={patient.firstName} lastName={patient.lastName} unread={unread}>{children}</PortalShell>
}
