import StaffLoginForm from "@/components/admin/StaffLoginForm"
import { ssoEnabled, ssoLabel } from "@/lib/oidc"

export const dynamic = "force-dynamic"
export const metadata = { title: "Staff sign in" }

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ sso?: string; idle?: string }> }) {
  const { sso, idle } = await searchParams
  return <StaffLoginForm sso={ssoEnabled() ? ssoLabel() : null} ssoError={sso} idle={idle === "1"} />
}
