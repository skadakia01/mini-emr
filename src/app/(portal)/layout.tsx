import { addDays } from "date-fns"
import { getPatientFromSession, proxyRecords } from "@/lib/auth-guard"
import { prisma } from "@/lib/prisma"
import { translator, isLocale } from "@/lib/i18n"
import { getLocale } from "@/lib/i18n-server"
import { formStatuses, formsDue } from "@/lib/forms"
import PortalShell, { type ShellLabels } from "@/components/portal/PortalShell"

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const patient = await getPatientFromSession()
  const locale = await getLocale()
  if (!patient) return <div lang={locale} className="min-h-screen bg-background print:bg-white print:min-h-0">{children}</div>

  const t = translator(isLocale(locale) ? locale : "en")
  const hasVideoVisit = patient.appointments.some((a) => a.visitType === "TELEHEALTH" && (a.repeatSchedule !== "NONE" || a.dateTime > new Date()) && a.dateTime < addDays(new Date(), 90))
  const [unread, statuses, records] = await Promise.all([
    prisma.messageThread.count({ where: { patientId: patient.id, unreadByPatient: true } }),
    formStatuses(patient.id, hasVideoVisit),
    proxyRecords(patient.account.id),
  ])
  const labels: ShellLabels = {
    home: t("nav.home"), visits: t("nav.visits"), meds: t("nav.meds"), health: t("nav.health"), messages: t("nav.messages"),
    forms: t("nav.forms"), checkins: t("nav.checkins"), documents: t("nav.documents"), billing: t("nav.billing"), profile: t("nav.profile"),
    signOut: t("shell.signOut"), messageTeam: t("shell.messageTeam"), openMenu: t("shell.openMenu"), closeMenu: t("shell.closeMenu"),
    skip: t("shell.skip"), viewing: t("shell.viewing"), myRecord: t("shell.myRecord"), switchBack: t("shell.switchBack"),
  }
  return (
    <PortalShell
      firstName={patient.firstName}
      lastName={patient.lastName}
      unread={unread}
      formsDue={formsDue(statuses).length}
      locale={locale}
      labels={labels}
      account={{ id: patient.account.id, name: `${patient.account.firstName} ${patient.account.lastName}` }}
      recordId={patient.id}
      records={records}
      proxyBanner={patient.viaProxy ? t("shell.proxyBanner", { name: `${patient.firstName} ${patient.lastName}`, relationship: patient.viaProxy.relationship.toLowerCase() }) : null}
    >
      {children}
    </PortalShell>
  )
}
