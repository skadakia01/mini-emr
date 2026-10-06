import { redirect } from "next/navigation"
import { getPatientFromSession } from "@/lib/auth-guard"
import LoginForm from "@/components/portal/LoginForm"

const NOTICES: Record<string, string> = {
  reset: "Your password has been reset. Sign in with your new password.",
  "pw-changed": "Password changed. Please sign in again.",
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  // Check for a *valid* session: a stale one (e.g. after a password change) would loop with /dashboard.
  if (await getPatientFromSession()) redirect("/dashboard")
  const { notice } = await searchParams
  return <LoginForm notice={notice ? NOTICES[notice] : undefined} />
}
