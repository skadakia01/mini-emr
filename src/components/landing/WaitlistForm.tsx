"use client"

import { useState } from "react"
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function WaitlistForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("")
  const [organization, setOrganization] = useState("")
  const [role, setRole] = useState("")
  const [state, setState] = useState<"idle" | "busy" | "done">("idle")
  const [error, setError] = useState("")

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState("busy")
    setError("")
    try {
      await apiFetch("/api/waitlist", "POST", { email, organization, role })
      setState("done")
    } catch (err) {
      setError((err as Error).message)
      setState("idle")
    }
  }

  if (state === "done") {
    return (
      <p role="status" className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-300">
        <CheckCircle2 className="w-5 h-5" /> You&apos;re on the list. We&apos;ll email {email} when early access opens.
      </p>
    )
  }

  const input =
    "h-11 rounded-xl border border-border bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
  return (
    <form onSubmit={submit} className="w-full">
      <div className={compact ? "flex flex-col sm:flex-row gap-2" : "grid gap-3 sm:grid-cols-2"}>
        <label className="sr-only" htmlFor={`wl-email-${compact}`}>Work email</label>
        <input id={`wl-email-${compact}`} type="email" required autoComplete="email" placeholder="you@yourpractice.com" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} ${compact ? "sm:flex-1" : "sm:col-span-2"}`} />
        {!compact && (
          <>
            <label className="sr-only" htmlFor="wl-org">Practice or organization</label>
            <input id="wl-org" placeholder="Practice name (optional)" value={organization} onChange={(e) => setOrganization(e.target.value)} className={input} maxLength={150} />
            <label className="sr-only" htmlFor="wl-role">Your role</label>
            <select id="wl-role" value={role} onChange={(e) => setRole(e.target.value)} className={input}>
              <option value="">Your role (optional)</option>
              <option>Physician / clinician</option>
              <option>Practice manager</option>
              <option>Front desk</option>
              <option>IT / operations</option>
              <option>Patient</option>
              <option>Other</option>
            </select>
          </>
        )}
        <button
          type="submit"
          disabled={state === "busy"}
          className={`h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-60 ${compact ? "" : "sm:col-span-2"}`}
        >
          {state === "busy" ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Join the waitlist <ArrowRight className="w-4 h-4" /></>}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  )
}
