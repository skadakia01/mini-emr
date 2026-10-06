import { requireStaffPage } from "@/lib/staff-session"
import ChangePasswordForm from "@/components/shared/ChangePasswordForm"
import PushToggle from "@/components/shared/PushToggle"
import { ROLE_LABEL } from "@/config/roles"

export const dynamic = "force-dynamic"
export const metadata = { title: "My account" }

export default async function AccountPage() {
  const me = await requireStaffPage()
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-foreground">My account</h1>
      <section className="bg-card border border-border rounded-xl shadow-sm p-6 space-y-1">
        <p className="text-lg font-semibold text-foreground">{me.name}</p>
        <p className="text-sm text-muted-foreground">{me.email} · {ROLE_LABEL[me.role]}</p>
      </section>
      <section className="bg-card border border-border rounded-xl shadow-sm p-6">
        <h2 className="text-base font-semibold text-foreground mb-1">Notifications</h2>
        <p className="text-sm text-muted-foreground mb-4">Alerts on this device for new patient messages and urgent screening results.</p>
        <PushToggle />
      </section>
      <section className="bg-card border border-border rounded-xl shadow-sm p-6">
        <h2 className="text-base font-semibold text-foreground mb-1">Change password</h2>
        <p className="text-sm text-muted-foreground mb-4">Signs out your other devices.</p>
        <ChangePasswordForm endpoint="/api/staff/me/password" />
      </section>
    </div>
  )
}
