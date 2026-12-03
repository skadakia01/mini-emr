"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"
import { WEEKDAYS, minutesToTime, timeToMinutes } from "@/lib/availability"

type BlockRow = { weekday: number; start: string; end: string; locationId: string; visitType: "" | "IN_PERSON" | "TELEHEALTH" }
export type ProviderAvailability = {
  id: number; name: string; role: string; selfBookable: boolean; slotMinutes: number
  schedules: { weekday: number; startMinute: number; endMinute: number; locationId: number | null; visitType: "IN_PERSON" | "TELEHEALTH" | null }[]
  timeOff: { id: number; startsAt: string; endsAt: string; reason: string | null }[]
}

const field = "rounded-lg border border-border bg-card px-2 py-1.5 text-sm"

export default function AvailabilityEditor({ provider, locations }: { provider: ProviderAvailability; locations: { id: number; name: string }[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [bookable, setBookable] = useState(provider.selfBookable)
  const [slot, setSlot] = useState(provider.slotMinutes)
  const [rows, setRows] = useState<BlockRow[]>(
    provider.schedules
      .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)
      .map((b) => ({ weekday: b.weekday, start: minutesToTime(b.startMinute), end: minutesToTime(b.endMinute), locationId: b.locationId ? String(b.locationId) : "", visitType: b.visitType ?? "" })),
  )
  const [off, setOff] = useState({ startsAt: "", endsAt: "", reason: "" })

  async function run(fn: () => Promise<unknown>, ok: string, after?: () => void) {
    setBusy(true)
    try { await fn(); toast.success(ok); after?.(); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }
  const update = (i: number, patch: Partial<BlockRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <section className="bg-card border border-border rounded-xl shadow-sm">
      <div className="px-5 py-4 border-b border-border flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-sm font-semibold text-foreground">{provider.name}</h2>
          <p className="text-xs text-muted-foreground">{provider.role}</p>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bookable} onChange={(e) => setBookable(e.target.checked)} /> Patients can book online</label>
        <label className="flex items-center gap-2 text-sm">Slot
          <select value={slot} onChange={(e) => setSlot(Number(e.target.value))} className={field}>
            {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </label>
      </div>

      <div className="px-5 py-4 space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Weekly hours</p>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">No hours set: this provider can&apos;t be booked online.</p>}
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <select aria-label="Day" value={r.weekday} onChange={(e) => update(i, { weekday: Number(e.target.value) })} className={field}>
              {WEEKDAYS.map((d, n) => <option key={d} value={n}>{d}</option>)}
            </select>
            <Input aria-label="Start" type="time" step={900} value={r.start} onChange={(e) => update(i, { start: e.target.value })} className="w-28" />
            <span className="text-sm text-muted-foreground">to</span>
            <Input aria-label="End" type="time" step={900} value={r.end} onChange={(e) => update(i, { end: e.target.value })} className="w-28" />
            <select aria-label="Visit type" value={r.visitType} onChange={(e) => update(i, { visitType: e.target.value as BlockRow["visitType"] })} className={field}>
              <option value="">In person or video</option>
              <option value="IN_PERSON">In person only</option>
              <option value="TELEHEALTH">Video only</option>
            </select>
            <select aria-label="Location" value={r.locationId} onChange={(e) => update(i, { locationId: e.target.value })} className={field}>
              <option value="">No location</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <button aria-label="Remove block" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <Button size="sm" variant="outline" onClick={() => setRows([...rows, { weekday: 1, start: "09:00", end: "17:00", locationId: locations[0] ? String(locations[0].id) : "", visitType: "" }])}><Plus className="w-4 h-4" /> Add hours</Button>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => run(() => apiFetch(`/api/staff/${provider.id}/availability`, "PUT", {
              selfBookable: bookable, slotMinutes: slot,
              blocks: rows.map((r) => ({ weekday: r.weekday, startMinute: timeToMinutes(r.start), endMinute: timeToMinutes(r.end), locationId: r.locationId ? Number(r.locationId) : null, visitType: r.visitType || null })),
            }), "Availability saved")}
          >
            Save hours
          </Button>
        </div>
      </div>

      <div className="px-5 py-4 border-t border-border space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Time off</p>
        {provider.timeOff.length === 0 ? <p className="text-sm text-muted-foreground">None planned.</p> : (
          <ul className="space-y-1">
            {provider.timeOff.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-sm">
                {format(new Date(t.startsAt), "MMM d, h:mm a")} – {format(new Date(t.endsAt), "MMM d, h:mm a")}{t.reason && <span className="text-muted-foreground">· {t.reason}</span>}
                <button aria-label="Remove time off" disabled={busy} onClick={() => run(() => apiFetch(`/api/time-off/${t.id}`, "DELETE"), "Time off removed")} className="p-1 rounded text-muted-foreground hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => apiFetch(`/api/staff/${provider.id}/time-off`, "POST", { startsAt: new Date(off.startsAt).toISOString(), endsAt: new Date(off.endsAt).toISOString(), reason: off.reason }), "Time off added", () => setOff({ startsAt: "", endsAt: "", reason: "" }))
          }}
        >
          <Input aria-label="From" type="datetime-local" required value={off.startsAt} onChange={(e) => setOff({ ...off, startsAt: e.target.value })} className="w-52" />
          <Input aria-label="Until" type="datetime-local" required value={off.endsAt} onChange={(e) => setOff({ ...off, endsAt: e.target.value })} className="w-52" />
          <Input aria-label="Reason" placeholder="Reason (optional)" value={off.reason} onChange={(e) => setOff({ ...off, reason: e.target.value })} className="w-48" />
          <Button size="sm" variant="outline" type="submit" disabled={busy}>Add time off</Button>
        </form>
      </div>
    </section>
  )
}
