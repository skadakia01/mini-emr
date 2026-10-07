"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ShieldCheck, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

export default function TwoFactorSetup({ enabled, required }: { enabled: boolean; required: boolean }) {
  const router = useRouter()
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    try { await fn() } catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }

  if (enabled) {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-300"><ShieldCheck className="w-4 h-4" /> Two-factor authentication is on.</p>
        {!required && (
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await apiFetch("/api/staff/me/2fa", "DELETE", { code }); toast.success("Two-factor turned off"); setCode(""); router.refresh() }) }}>
            <Input aria-label="Current code" inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="w-36" />
            <Button type="submit" variant="outline" disabled={busy || code.length !== 6}>Turn off</Button>
          </form>
        )}
      </div>
    )
  }

  if (!setup) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Add a second step at sign-in using an authenticator app (Google Authenticator, 1Password, Authy, Microsoft Authenticator).</p>
        <Button disabled={busy} onClick={() => run(async () => setSetup((await apiFetch<{ data: { secret: string; qr: string } }>("/api/staff/me/2fa", "POST")).data))}>
          <Smartphone className="w-4 h-4" /> Set up two-factor
        </Button>
      </div>
    )
  }

  return (
    <div className="grid gap-6 sm:grid-cols-[220px_1fr] items-start">
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
      <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded-lg border border-border bg-white p-2" />
      <div className="space-y-4">
        <ol className="list-decimal pl-5 text-sm space-y-1 text-foreground/80">
          <li>Open your authenticator app and scan the code.</li>
          <li>Can&apos;t scan? Enter this key: <code className="break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code></li>
          <li>Type the 6-digit code it shows to finish.</li>
        </ol>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await apiFetch("/api/staff/me/2fa", "PUT", { code }); toast.success("Two-factor is on"); setSetup(null); setCode(""); router.replace("/admin/account"); router.refresh() }) }}>
          <Input aria-label="Code from your app" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="w-36 font-mono tracking-widest" autoFocus />
          <Button type="submit" disabled={busy || code.length !== 6}>Confirm</Button>
        </form>
      </div>
    </div>
  )
}
