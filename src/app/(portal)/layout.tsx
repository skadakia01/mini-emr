import { getPatientFromSession } from "@/lib/auth-guard"
import PortalNav from "@/components/portal/PortalNav"

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const patient = await getPatientFromSession()
  return (
    <div className="min-h-screen bg-background">
      {patient && <PortalNav firstName={patient.firstName} lastName={patient.lastName} />}
      {children}
    </div>
  )
}
