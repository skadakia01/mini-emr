"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiFetch } from "@/lib/client-fetch"
import { timeToMinutes, zonedTime } from "@/lib/availability"

export type ShiftInit = { id: number; start: string; end: string; locationId: number | null; note: string | null }

/** Add (no `shift`) or edit a shift for one person on one day. Times are wall-clock in the practice zone; an end before the start means overnight. */
export default function ShiftEditor({ staffId, staffName, day, dayLabel, tz, locations, shift }: {
  staffId: number; staffName: string; day: string; dayLabel: string; tz: string; locations: { id: number; name: string }[]; shift?: ShiftInit & { label: string }
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState(shift?.start ?? "09:00")
  const [end, setEnd] = useState(shift?.end ?? "17:00")
  const [locationId, setLocationId] = useState(shift?.locationId ? String(shift.locationId) : locations[0] ? String(locations[0].id) : "")
  const [note, setNote] = useState(shift?.note ?? "")
  const [busy, setBusy] = useState(false)
  const [y, m, d] = day.split("-").map(Number)
  const overnight = timeToMinutes(end) <= timeToMinutes(start)

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try { await fn(); toast.success(ok); setOpen(false); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }
  const body = () => {
    const startsAt = zonedTime(y, m - 1, d, timeToMinutes(start), tz)
    const endsAt = zonedTime(y, m - 1, d + (overnight ? 1 : 0), timeToMinutes(end), tz)
    return { staffId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), locationId: locationId ? Number(locationId) : null, note }
  }

  return (
    <>
      {shift ? (
        <button onClick={() => setOpen(true)} className="w-full whitespace-pre-line rounded-md border border-primary/30 bg-primary/10 px-1.5 py-1 text-left text-[11px] font-medium leading-snug text-primary hover:bg-primary/15" aria-label={`Edit ${staffName}'s shift on ${dayLabel}: ${shift.label}`}>
          {shift.label}
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="flex w-full items-center justify-center rounded-md border border-dashed border-border py-1 text-muted-foreground opacity-60 hover:opacity-100 hover:border-primary hover:text-primary" aria-label={`Add a shift for ${staffName} on ${dayLabel}`}>
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}
      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{shift ? "Edit shift" : "Add shift"}: {staffName}, {dayLabel}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><label htmlFor="sh-start" className="block text-xs font-semibold mb-1">Start</label><Input id="sh-start" type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div><label htmlFor="sh-end" className="block text-xs font-semibold mb-1">End</label><Input id="sh-end" type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          </div>
          {overnight && <p className="text-xs text-amber-700 dark:text-amber-400">Ends the next day (overnight shift).</p>}
          <div>
            <label htmlFor="sh-loc" className="block text-xs font-semibold mb-1">Location</label>
            <select id="sh-loc" value={locationId} onChange={(e) => setLocationId(e.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm">
              <option value="">None / remote</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div><label htmlFor="sh-note" className="block text-xs font-semibold mb-1">Note <span className="font-normal text-muted-foreground">(optional)</span></label><Input id="sh-note" maxLength={200} placeholder="e.g. Front desk cover" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => run(() => apiFetch(shift ? `/api/shifts/${shift.id}` : "/api/shifts", shift ? "PUT" : "POST", body()), shift ? "Shift updated" : "Shift added")}>{shift ? "Save" : "Add shift"}</Button>
            {shift && <Button variant="outline" disabled={busy} onClick={() => confirm("Delete this shift?") && run(() => apiFetch(`/api/shifts/${shift.id}`, "DELETE"), "Shift deleted")}>Delete</Button>}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
