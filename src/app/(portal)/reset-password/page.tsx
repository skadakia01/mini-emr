import AuthCard from "@/components/portal/AuthCard"
import ResetPasswordForm from "@/components/portal/ResetPasswordForm"

export const metadata = { title: "Reset password" }

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  return (
    <AuthCard title="Choose a new password" subtitle="This signs you out of all other devices.">
      {token
        ? <ResetPasswordForm token={token} />
        : <p className="text-sm text-destructive">This link is missing its token. Request a new one from the sign-in page.</p>}
    </AuthCard>
  )
}
