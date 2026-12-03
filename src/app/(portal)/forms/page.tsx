import Link from "next/link"
import { CheckCircle2, ClipboardSignature, RefreshCw } from "lucide-react"
import { requirePatient } from "@/lib/auth-guard"
import { getT } from "@/lib/i18n-server"
import { formatDateFor } from "@/lib/i18n"
import { formStatuses } from "@/lib/forms"

export const dynamic = "force-dynamic"
export const metadata = { title: "Forms" }

export default async function FormsPage() {
  const patient = await requirePatient()
  const { t, locale } = await getT()
  const statuses = await formStatuses(patient.id, patient.appointments.some((a) => a.visitType === "TELEHEALTH"))

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("forms.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t("forms.intro")}</p>
      </div>
      <ul className="bg-card border border-border rounded-xl shadow-sm divide-y divide-border">
        {statuses.map(({ def, state, signedAt, required }) => (
          <li key={def.kind} className="flex items-center gap-4 px-5 py-4">
            {state === "signed" ? <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" aria-hidden /> : state === "renew" ? <RefreshCw className="w-5 h-5 text-amber-600 flex-shrink-0" aria-hidden /> : <ClipboardSignature className="w-5 h-5 text-primary flex-shrink-0" aria-hidden />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{def.title}</p>
              <p className="text-xs text-muted-foreground">{def.summary}</p>
              <p className={`text-xs mt-1 font-medium ${state === "signed" ? "text-emerald-700 dark:text-emerald-400" : required ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
                {state === "signed" && signedAt ? t("forms.signed", { date: formatDateFor(locale, signedAt, { dateStyle: "medium" }) }) : state === "renew" ? t("forms.renew") : t("forms.needed")}
              </p>
            </div>
            <Link href={`/forms/${def.kind}`} className={`text-sm font-medium px-3 py-2 rounded-lg ${state === "signed" ? "border border-border hover:bg-muted" : "bg-primary text-primary-foreground hover:opacity-90"}`}>
              {t("forms.open")}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
