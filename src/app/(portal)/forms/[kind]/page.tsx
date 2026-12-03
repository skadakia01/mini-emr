import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { requirePatient } from "@/lib/auth-guard"
import { getT } from "@/lib/i18n-server"
import { formByKind } from "@/config/forms"
import FormFiller from "@/components/portal/FormFiller"

export const dynamic = "force-dynamic"
export const metadata = { title: "Form" }

export default async function FormPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ next?: string }> }) {
  const patient = await requirePatient()
  const def = formByKind((await params).kind)
  if (!def) notFound()
  const { t } = await getT()
  const next = (await searchParams).next
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/forms" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> {t("forms.title")}</Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">{def.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{def.summary}</p>
      </div>
      <FormFiller
        kind={def.kind}
        signerName={`${patient.account.firstName} ${patient.account.lastName}`}
        // Only same-site paths, so the redirect can't be abused.
        next={next?.startsWith("/") && !next.startsWith("//") ? next : "/forms"}
        labels={{ signature: t("forms.signature"), signatureHint: t("forms.signatureHint"), submit: t("forms.submit"), saved: t("forms.saved") }}
      />
    </div>
  )
}
