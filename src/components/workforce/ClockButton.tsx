"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Clock } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

const elapsed = (since: string, now: number) => {
  const m = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000))
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`
}

/** Top-bar time clock: shows how long you've been clocked in. Breaks are entered when clocking out. */
export default function ClockButton({ clockedInAt }: { clockedInAt: string | null }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!clockedInAt) return
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [clockedInAt])

  async function clock(action: "in" | "out") {
    let breakMinutes = 0
    if (action === "out") {
      const answer = prompt("Unpaid break taken during this shift (minutes):", "0")
      if (answer === null) return
      breakMinutes = Math.max(0, Math.min(240, Math.round(Number(answer) || 0)))
    }
    setBusy(true)
    try {
      await apiFetch("/api/time/clock", "POST", { action, breakMinutes })
      toast.success(action === "in" ? "Clocked in" : "Clocked out")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return clockedInAt ? (
    <button
      disabled={busy}
      onClick={() => clock("out")}
      className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
      title="You're clocked in. Click to clock out."
    >
      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden />
      <span className="tabular-nums">{elapsed(clockedInAt, now)}</span>
      <span className="hidden sm:inline">· Clock out</span>
    </button>
  ) : (
    <button disabled={busy} onClick={() => clock("in")} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted">
      <Clock className="w-4 h-4" aria-hidden /> <span className="hidden sm:inline">Clock in</span>
    </button>
  )
}
