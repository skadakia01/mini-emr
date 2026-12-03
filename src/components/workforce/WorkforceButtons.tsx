"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

function useRun() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>, ok: string | ((r: unknown) => string)) => {
    setBusy(true)
    try { const r = await fn(); toast.success(typeof ok === "string" ? ok : ok(r)); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }
  return { busy, run }
}

export function CopyWeekButton({ from, to, fromLabel }: { from: string; to: string; fromLabel: string }) {
  const { busy, run } = useRun()
  return (
    <Button
      variant="outline"
      disabled={busy}
      onClick={() => confirm(`Copy every shift from the week of ${fromLabel} into this week? Shifts that would overlap or fall on approved time off are skipped.`) &&
        run(() => apiFetch<{ data: { created: number; skipped: number } }>("/api/shifts/copy-week", "POST", { from, to }), (r) => {
          const { created, skipped } = (r as { data: { created: number; skipped: number } }).data
          return `Copied ${created} shift${created === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}`
        })}
    >
      <Copy className="w-4 h-4" /> Copy last week
    </Button>
  )
}

export function ApproveTimesheetButton({ staffId, weekStart, approved }: { staffId: number; weekStart: string; approved: boolean }) {
  const { busy, run } = useRun()
  return approved ? (
    <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm("Unapprove this week? Entries become editable again.") && run(() => apiFetch("/api/timesheets/approve", "DELETE", { staffId, weekStart }), "Unapproved")}>Unapprove</Button>
  ) : (
    <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => apiFetch("/api/timesheets/approve", "POST", { staffId, weekStart }), "Timesheet approved")}>Approve</Button>
  )
}

export function PtoAllowanceInput({ staffId, value }: { staffId: number; value: number }) {
  const { busy, run } = useRun()
  const [v, setV] = useState(String(value))
  return (
    <form className="flex items-center justify-end gap-1" onSubmit={(e) => { e.preventDefault(); run(() => apiFetch(`/api/staff/${staffId}/pto`, "PATCH", { ptoDaysPerYear: Number(v) }), "Allowance saved") }}>
      <Input aria-label="PTO days per year" type="number" min={0} max={60} step={0.5} value={v} onChange={(e) => setV(e.target.value)} className="h-8 w-20 text-right" />
      {Number(v) !== value && <Button size="sm" type="submit" disabled={busy}>Save</Button>}
    </form>
  )
}
