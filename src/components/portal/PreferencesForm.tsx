"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { apiFetch } from "@/lib/client-fetch"
import { LOCALES, LOCALE_NAME, type Locale } from "@/lib/i18n"

type Prefs = { notifyEmail: boolean; notifySms: boolean; notifyPush: boolean; locale: Locale }

export default function PreferencesForm({ initial, hasPhone, smsAvailable, labels }: {
  initial: Prefs; hasPhone: boolean; smsAvailable: boolean
  labels: { email: string; sms: string; smsNeedsPhone: string; push: string; language: string; saved: string }
}) {
  const router = useRouter()
  const [prefs, setPrefs] = useState(initial)
  async function save(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      await apiFetch("/api/portal/preferences", "PATCH", patch)
      toast.success(labels.saved)
      if (patch.locale) router.refresh()
    } catch (err) {
      setPrefs(prefs)
      toast.error((err as Error).message)
    }
  }
  const row = "flex items-center justify-between gap-4 py-2"
  return (
    <div className="divide-y divide-border">
      <label className={row}><span className="text-sm">{labels.email}</span><input type="checkbox" className="w-4 h-4" checked={prefs.notifyEmail} onChange={(e) => save({ notifyEmail: e.target.checked })} /></label>
      {smsAvailable && (
        <label className={row}>
          <span className="text-sm">{labels.sms}{!hasPhone && <span className="block text-xs text-muted-foreground">{labels.smsNeedsPhone}</span>}</span>
          <input type="checkbox" className="w-4 h-4" disabled={!hasPhone} checked={prefs.notifySms} onChange={(e) => save({ notifySms: e.target.checked })} />
        </label>
      )}
      <label className={row}><span className="text-sm">{labels.push}</span><input type="checkbox" className="w-4 h-4" checked={prefs.notifyPush} onChange={(e) => save({ notifyPush: e.target.checked })} /></label>
      <label className={row}>
        <span className="text-sm">{labels.language}</span>
        <select value={prefs.locale} onChange={(e) => save({ locale: e.target.value as Locale })} className="rounded-lg border border-border bg-card px-2 py-1.5 text-sm">
          {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAME[l]}</option>)}
        </select>
      </label>
    </div>
  )
}
