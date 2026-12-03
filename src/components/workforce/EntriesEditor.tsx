"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiFetch } from "@/lib/client-fetch"
import { timeToMinutes, zonedTime } from "@/lib/availability"

export type EntryRow = { id: number; day: string; in: string; out: string | null; breakMinutes: number; note: string | null; hours: string }
type Draft = { id: number | null; day: string; in: string; out: string; breakMinutes: string; note: string }

/** Manager corrections for one person's week. Times are wall-clock in the practice zone. */
export default function EntriesEditor({ staffId, staffName, entries, days, tz, locked }: { staffId: number; staffName: string; entries: EntryRow[]; days: string[]; tz: string; locked: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const at = (day: string, time: string) => {
    const [y, m, d] = day.split("-").map(Number)
    return zonedTime(y, m - 1, d, timeToMinutes(time), tz)
  }
  async function save() {
    if (!draft) return
    const clockIn = at(draft.day, draft.in)
    let clockOut = draft.out ? at(draft.day, draft.out) : null
    if (clockOut && clockOut <= clockIn) clockOut = new Date(+clockOut + 86_400_000) // past midnight
    setBusy(true)
    try {
      await apiFetch(draft.id ? `/api/time-entries/${draft.id}` : "/api/time-entries", draft.id ? "PUT" : "POST", {
        staffId, clockIn: clockIn.toISOString(), clockOut: clockOut?.toISOString() ?? null, breakMinutes: Number(draft.breakMinutes) || 0, note: draft.note,
      })
      toast.success("Saved")
      setDraft(null)
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function remove(id: number) {
    if (!confirm("Delete this time entry?")) return
    try { await apiFetch(`/api/time-entries/${id}`, "DELETE"); toast.success("Deleted"); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
  }

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Entries ({entries.length})</Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); setDraft(null) }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>Time entries: {staffName}</DialogTitle></DialogHeader>
          {locked && <p className="text-xs text-amber-700 dark:text-amber-400">This week is approved. Unapprove it to make changes.</p>}
          {entries.length === 0 ? <p className="text-sm text-muted-foreground">No entries this week.</p> : (
            <ul className="divide-y divide-border rounded-lg border border-border text-sm">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="w-24">{e.day}</span>
                  <span className="flex-1 tabular-nums">{e.in} – {e.out ?? "open"} · {e.breakMinutes}m break{e.note && ` · ${e.note}`}</span>
                  <span className="tabular-nums font-medium">{e.hours}</span>
                  {!locked && <button aria-label="Edit entry" onClick={() => setDraft({ id: e.id, day: e.day, in: e.in, out: e.out ?? "", breakMinutes: String(e.breakMinutes), note: e.note ?? "" })} className="p-1 text-muted-foreground hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>}
                  {!locked && <button aria-label="Delete entry" onClick={() => remove(e.id)} className="p-1 text-muted-foreground hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}
                </li>
              ))}
            </ul>
          )}
          {!locked && !draft && <Button size="sm" variant="outline" onClick={() => setDraft({ id: null, day: days[0], in: "09:00", out: "17:00", breakMinutes: "30", note: "" })}>Add missing entry</Button>}
          {draft && (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="text-xs font-semibold">Day
                  <select value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} className="mt-1 w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm font-normal">
                    {days.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold">In<Input type="time" value={draft.in} onChange={(e) => setDraft({ ...draft, in: e.target.value })} className="mt-1" /></label>
                <label className="text-xs font-semibold">Out<Input type="time" value={draft.out} onChange={(e) => setDraft({ ...draft, out: e.target.value })} className="mt-1" /></label>
                <label className="text-xs font-semibold">Break (min)<Input type="number" min={0} max={240} value={draft.breakMinutes} onChange={(e) => setDraft({ ...draft, breakMinutes: e.target.value })} className="mt-1" /></label>
              </div>
              <Input placeholder="Reason for the correction" maxLength={200} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
              <div className="flex gap-2">
                <Button size="sm" disabled={busy} onClick={save}>Save</Button>
                <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
