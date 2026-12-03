"use client"

import { useRouter } from "next/navigation"
import { Languages } from "lucide-react"
import { LOCALES, LOCALE_NAME, type Locale } from "@/lib/i18n"

export default function LanguageSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter()
  return (
    <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <Languages className="w-4 h-4" aria-hidden />
      <span className="sr-only">Language / Idioma</span>
      <select
        value={locale}
        onChange={async (e) => {
          await fetch("/api/portal/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale: e.target.value }) })
          router.refresh()
        }}
        className="rounded-lg border border-border bg-card px-2 py-1 text-sm text-foreground"
      >
        {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAME[l]}</option>)}
      </select>
    </label>
  )
}
