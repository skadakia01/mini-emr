import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import PortalNav from "@/components/portal/PortalNav"

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)

  return (
    <div className="min-h-screen bg-background">
      {session?.user && (
        <PortalNav firstName={session.user.firstName} lastName={session.user.lastName ?? ""} />
      )}
      {children}
    </div>
  )
}
