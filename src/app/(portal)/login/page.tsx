import { redirect } from "next/navigation"
import { getPatientFromSession } from "@/lib/auth-guard"
import LoginForm from "@/components/portal/LoginForm"
import LanguageSwitcher from "@/components/portal/LanguageSwitcher"
import { getLocale } from "@/lib/i18n-server"

const NOTICES: Record<string, string> = {
  reset: "Your password has been reset. Sign in with your new password.",
  "pw-changed": "Password changed. Please sign in again.",
  idle: "You were signed out after 30 minutes without activity to protect your information.",
}

export const metadata = { title: "Patient sign in" }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ notice?: string; idle?: string }> }) {
  // Check for a *valid* session: a stale one (e.g. after a password change) would loop with /dashboard.
  if (await getPatientFromSession()) redirect("/dashboard")
  const { notice, idle } = await searchParams
  return (
    <>
      <div className="fixed right-4 top-4 z-10"><LanguageSwitcher locale={await getLocale()} /></div>
      <LoginForm notice={idle ? NOTICES.idle : notice ? NOTICES[notice] : undefined} />
    </>
  )
}
