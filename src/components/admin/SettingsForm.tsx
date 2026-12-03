"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/client-fetch"

type S = {
  name: string; addressLine: string; city: string; state: string; zip: string; phone: string | null; email: string | null; website: string | null
  npi: string | null; taxId: string | null; invoiceFooter: string | null; paymentTermsDays: number; require2fa: boolean; updatedAt: string
  copayCents: number; idleTimeoutMinutes: number
}

export default function SettingsForm({ settings, hasLogo }: { settings: S; hasLogo: boolean }) {
  const router = useRouter()
  const [f, setF] = useState({ ...settings, phone: settings.phone ?? "", email: settings.email ?? "", website: settings.website ?? "", npi: settings.npi ?? "", taxId: settings.taxId ?? "", invoiceFooter: settings.invoiceFooter ?? "", copayDollars: (settings.copayCents / 100).toFixed(2) })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`s-${k}`}>{label}</Label>
      <Input id={`s-${k}`} value={String(f[k] ?? "")} onChange={set(k)} {...props} />
    </div>
  )

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const { updatedAt: _u, copayDollars, ...body } = f
      void _u
      await apiFetch("/api/settings", "PATCH", {
        ...body, paymentTermsDays: Number(f.paymentTermsDays), idleTimeoutMinutes: Number(f.idleTimeoutMinutes),
        copayCents: Math.round(Number(copayDollars) * 100),
      })
      toast.success("Settings saved")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function uploadLogo(file: File) {
    const body = new FormData()
    body.set("file", file)
    const res = await fetch("/api/settings/logo", { method: "POST", body })
    if (!res.ok) return toast.error((await res.json().catch(() => ({}))).error ?? "Upload failed")
    toast.success("Logo updated")
    router.refresh()
  }

  const card = "bg-card border border-border rounded-xl shadow-sm p-5 space-y-4"
  return (
    <form onSubmit={save} className="space-y-6">
      <section className={card}>
        <h2 className="text-sm font-semibold">Practice</h2>
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-xl border border-border bg-muted flex items-center justify-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny, auth-free, changes often */}
            {hasLogo ? <img src={`/api/settings/logo?v=${encodeURIComponent(settings.updatedAt)}`} alt="Practice logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-muted-foreground">No logo</span>}
          </div>
          <label className="cursor-pointer rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted">
            Upload logo
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadLogo(file) }} />
          </label>
          {hasLogo && (
            <button type="button" className="text-sm text-muted-foreground hover:text-red-600" onClick={async () => { await apiFetch("/api/settings/logo", "DELETE"); router.refresh() }}>Remove</button>
          )}
          <p className="text-xs text-muted-foreground">PNG, JPEG or WebP, up to 512 KB. Wide logos print best.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("name", "Practice name", { required: true })}
          {field("phone", "Phone")}
          {field("email", "Billing email", { type: "email" })}
          {field("website", "Website", { type: "url", placeholder: "https://" })}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-semibold">Address</h2>
        <div className="grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-6">{field("addressLine", "Street")}</div>
          <div className="sm:col-span-3">{field("city", "City")}</div>
          <div className="sm:col-span-1">{field("state", "State", { maxLength: 2, placeholder: "CA" })}</div>
          <div className="sm:col-span-2">{field("zip", "ZIP")}</div>
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-semibold">Billing & claims</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("npi", "Billing NPI", { inputMode: "numeric", placeholder: "10 digits" })}
          {field("taxId", "Tax ID (EIN)", { placeholder: "12-3456789" })}
          {field("paymentTermsDays", "Payment terms (days)", { type: "number", min: 0, max: 120 })}
          {field("copayDollars", "Copay at online check-in ($, 0 = none)", { type: "number", min: 0, max: 1000, step: "0.01" })}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-footer">Statement footer</Label>
          <textarea id="s-footer" rows={2} maxLength={500} value={f.invoiceFooter} onChange={set("invoiceFooter")} placeholder="e.g. Questions about your bill? Call us Mon–Fri 9–5." className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm" />
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-semibold">Security</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={f.require2fa} onChange={(e) => setF({ ...f, require2fa: e.target.checked })} className="mt-1 h-4 w-4" />
          <span>
            <span className="font-medium text-foreground">Require two-factor authentication for all staff</span>
            <span className="block text-muted-foreground">Anyone without it will be asked to set it up at their next sign-in before they can use anything else.</span>
          </span>
        </label>
        <div className="max-w-xs">{field("idleTimeoutMinutes", "Sign staff out after idle (minutes)", { type: "number", min: 5, max: 120 })}</div>
      </section>
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</Button>
    </form>
  )
}
