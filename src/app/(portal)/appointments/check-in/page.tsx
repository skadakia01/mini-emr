import Link from "next/link"
import { notFound } from "next/navigation"
import { CheckCircle2, ChevronLeft } from "lucide-react"
import { requirePatient } from "@/lib/auth-guard"
import { getT } from "@/lib/i18n-server"
import { formatDateFor } from "@/lib/i18n"
import { parseId } from "@/lib/api"
import { checkInContext, checkInOpen } from "@/lib/checkin"
import { getSettings } from "@/lib/settings"
import { formatCents } from "@/lib/billing"
import { stripeEnabled } from "@/lib/stripe"
import { practiceTz } from "@/lib/booking"
import CheckInForm from "@/components/portal/CheckInForm"

export const dynamic = "force-dynamic"
export const metadata = { title: "Check in" }

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ appointmentId?: string; at?: string }> }) {
  const patient = await requirePatient()
  const { t, locale } = await getT()
  const sp = await searchParams
  const appointmentId = parseId(sp.appointmentId ?? "")
  const at = new Date(sp.at ?? "")
  if (!appointmentId || isNaN(+at)) notFound()
  const ctx = await checkInContext(patient.id, appointmentId, at)
  if (!ctx) notFound()
  const { copayCents } = await getSettings()
  const when = formatDateFor(locale, ctx.occurrenceAt, { dateStyle: "full", timeStyle: "short" }, ctx.appt.location?.timezone ?? practiceTz())
  const back = `/appointments/check-in?appointmentId=${appointmentId}&at=${encodeURIComponent(at.toISOString())}`
  const card = "bg-card border border-border rounded-xl shadow-sm p-5"
  const step = (n: number, title: string) => <h2 className="text-sm font-semibold text-foreground mb-3"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs text-primary">{n}</span>{title}</h2>

  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/appointments" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> {t("appt.title")}</Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("ci.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{ctx.appt.providerName} · {when}{ctx.appt.location && ` · ${ctx.appt.location.name}`}</p>
      </div>

      {ctx.done ? (
        <div className={`${card} flex items-center gap-3`}><CheckCircle2 className="w-6 h-6 text-emerald-600" aria-hidden /><p className="text-sm font-medium">{t("ci.done")}</p></div>
      ) : !checkInOpen(ctx.occurrenceAt) ? (
        <p className={`${card} text-sm text-muted-foreground`}>{t("ci.closed")}</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("ci.intro")}</p>
          <section className={card}>
            {step(1, t("ci.step1"))}
            <dl className="grid sm:grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">Phone</dt><dd className="font-medium">{patient.phone ?? "—"}</dd></div>
              <div><dt className="text-muted-foreground">Address</dt><dd className="font-medium">{patient.address ?? "—"}</dd></div>
            </dl>
            <Link href="/profile" className="mt-2 inline-block text-sm text-primary hover:underline">{t("ci.editProfile")}</Link>
          </section>
          <section className={card}>
            {step(2, t("ci.step2"))}
            {ctx.policies.length === 0 ? <p className="text-sm text-muted-foreground">{t("ci.noInsurance")}</p> : (
              <ul className="space-y-1 text-sm">{ctx.policies.map((p) => <li key={p.id}><strong>{p.payerName}</strong>{p.planName && ` · ${p.planName}`} · ID {p.memberId}</li>)}</ul>
            )}
            <Link href="/billing" className="mt-2 inline-block text-sm text-primary hover:underline">{t("ci.updateInsurance")}</Link>
          </section>
          <section className={card}>
            {step(3, t("ci.step3"))}
            {ctx.due.length === 0 ? <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">{t("ci.formsDone")}</p> : (
              <>
                <p className="text-sm text-foreground mb-2">{t("ci.formsNeeded")}</p>
                <ul className="space-y-2">
                  {ctx.due.map((d) => (
                    <li key={d.def.kind}><Link href={`/forms/${d.def.kind}?next=${encodeURIComponent(back)}`} className="inline-flex items-center rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">{d.def.title}</Link></li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className={card}>
            {step(4, t("ci.step4"))}
            <p className="text-sm text-muted-foreground mb-4">{copayCents > 0 ? t("ci.copayDue", { amount: formatCents(copayCents) }) : t("ci.copayNone")}</p>
            <CheckInForm
              appointmentId={appointmentId}
              occurrenceAt={at.toISOString()}
              hasInsurance={ctx.policies.length > 0}
              copay={copayCents > 0 ? formatCents(copayCents) : null}
              canPayOnline={stripeEnabled()}
              blocked={ctx.due.length > 0}
              labels={{ detailsOk: t("ci.detailsOk"), insuranceOk: t("ci.insuranceOk"), submit: t("ci.submit"), payNow: t("ci.payNow"), done: t("ci.done") }}
            />
          </section>
        </>
      )}
    </div>
  )
}
