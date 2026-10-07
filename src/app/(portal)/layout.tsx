import { getPatientFromSession } from "@/lib/auth-guard"
import { prisma } from "@/lib/prisma"
import PortalNav from "@/components/portal/PortalNav"

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const patient = await getPatientFromSession()
  const unread = patient ? await prisma.messageThread.count({ where: { patientId: patient.id, unreadByPatient: true } }) : 0
  return (
    // Bottom padding clears the mobile tab bar (+ iOS home indicator).
    <div className={`min-h-screen bg-background print:bg-white print:min-h-0 ${patient ? "pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0" : ""}`}>
      {patient && <PortalNav firstName={patient.firstName} lastName={patient.lastName} unread={unread} />}
      {children}
    </div>
  )
}
