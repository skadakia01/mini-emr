import { formatDob } from "@/lib/utils"
import { requirePatient } from "@/lib/auth-guard"
import ProfileForm from "@/components/portal/ProfileForm"
import PatientPasswordSection from "@/components/portal/PatientPasswordSection"
import { AlertTriangle } from "lucide-react"
import PushToggle from "@/components/shared/PushToggle"
import PreferencesForm from "@/components/portal/PreferencesForm"
import CaregiverAccess from "@/components/portal/CaregiverAccess"
import { getT } from "@/lib/i18n-server"
import { activeProxies } from "@/lib/proxies"
import { prisma } from "@/lib/prisma"
import { smsEnabled } from "@/lib/notify"

export const dynamic = "force-dynamic"
export const metadata = { title: "Profile" }

export default async function ProfilePage() {
  const patient = await requirePatient()
  const { t, locale } = await getT()
  const [grants, heldLinks] = await Promise.all([
    activeProxies(patient.id),
    patient.viaProxy ? [] : prisma.patientProxy.findMany({ where: { proxyId: patient.account.id, revokedAt: null }, include: { patient: { select: { firstName: true, lastName: true } } } }),
  ])
  const held = heldLinks.map((l) => ({ id: l.id, name: `${l.patient.firstName} ${l.patient.lastName}`, relationship: l.relationship }))
  const card = "bg-card border border-border rounded-2xl shadow-sm p-6"
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t("nav.profile")}</h1>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-4">Personal details</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm mb-2">
          <div><dt className="text-muted-foreground">Name</dt><dd className="font-medium text-foreground">{patient.firstName} {patient.lastName}</dd></div>
          <div><dt className="text-muted-foreground">Email</dt><dd className="font-medium text-foreground break-all">{patient.email}</dd></div>
          <div><dt className="text-muted-foreground">Date of birth</dt><dd className="font-medium text-foreground">{formatDob(patient.dateOfBirth)}</dd></div>
        </dl>
        <p className="text-xs text-muted-foreground">To change your name, email or date of birth, please contact the office.</p>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-4">Contact information</h2>
        <ProfileForm phone={patient.phone ?? ""} address={patient.address ?? ""} />
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" /> Allergies on file
        </h2>
        <p className="text-xs text-muted-foreground mb-3">If anything here is wrong or missing, tell your care team at your next visit.</p>
        {patient.allergies.length === 0 ? (
          <p className="text-sm text-muted-foreground">No known allergies recorded.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {patient.allergies.map((a) => (
              <li key={a.id} className="text-sm px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-800 dark:text-red-300">
                <strong>{a.substance}</strong> · {a.severity.toLowerCase()}{a.reaction ? ` (${a.reaction})` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">Privacy</h2>
        <p className="text-sm text-muted-foreground">See every time staff opened your chart or documents. <a href="/access-log" className="font-medium text-primary hover:underline">View access history →</a></p>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">{t("profile.notifications")}</h2>
        <p className="text-sm text-muted-foreground mb-4">{t("profile.notificationsIntro")}</p>
        <PreferencesForm
          initial={{ notifyEmail: patient.notifyEmail, notifySms: patient.notifySms, notifyPush: patient.notifyPush, locale }}
          hasPhone={!!patient.phone}
          smsAvailable={smsEnabled() || process.env.NODE_ENV !== "production"}
          labels={{ email: t("profile.email"), sms: t("profile.sms"), smsNeedsPhone: t("profile.smsNeedsPhone"), push: t("profile.push"), language: t("profile.language"), saved: t("common.saved") }}
        />
        <div className="mt-4"><PushToggle /></div>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">{t("profile.caregivers")}</h2>
        <p className="text-sm text-muted-foreground mb-4">{t("profile.caregiversIntro")}</p>
        <CaregiverAccess
          rows={grants.map((g) => ({ id: g.id, name: `${g.proxy.firstName} ${g.proxy.lastName}`, relationship: g.relationship }))}
          createUrl="/api/portal/proxies"
          revokeBase="/api/portal/proxies/"
          canGrant={!patient.viaProxy}
          labels={{ none: t("profile.noCaregivers"), add: t("profile.addCaregiver"), email: t("profile.caregiverEmail"), relationship: t("profile.relationship"), revoke: t("profile.revoke") }}
        />
        {held.length > 0 && !patient.viaProxy && (
          <div className="mt-5">
            <p className="text-sm font-medium text-foreground mb-2">{t("profile.youCanView")}</p>
            <CaregiverAccess
              rows={held}
              createUrl="/api/portal/proxies"
              revokeBase="/api/portal/proxies/"
              canGrant={false}
              labels={{ none: "", add: "", email: "", relationship: "", revoke: t("profile.revoke") }}
            />
          </div>
        )}
      </section>

      {!patient.viaProxy && <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">Change password</h2>
        <p className="text-sm text-muted-foreground mb-4">You&apos;ll be signed out everywhere and asked to sign in again.</p>
        <PatientPasswordSection />
      </section>}
    </div>
  )
}
