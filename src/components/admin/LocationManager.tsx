"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { MapPin, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

type Loc = { id: number; name: string; address: string; phone: string | null; timezone: string; active: boolean; appointments: number }
const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"]

export default function LocationManager({ locations }: { locations: Loc[] }) {
  const router = useRouter()
  const empty = { name: "", address: "", phone: "", timezone: "America/New_York" }
  const [f, setF] = useState(empty)
  const [busy, setBusy] = useState(false)
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try { await fn(); toast.success(ok); router.refresh(); return true } catch (err) { toast.error((err as Error).message); return false } finally { setBusy(false) }
  }
  return (
    <div className="space-y-6">
      <ul className="grid gap-4 md:grid-cols-2">
        {locations.length === 0 && <li className="text-sm text-muted-foreground">No locations yet. Add your first clinic below.</li>}
        {locations.map((l) => (
          <li key={l.id} className={`bg-card border border-border rounded-xl p-5 shadow-sm ${l.active ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-primary mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">{l.name}</p>
                <p className="text-sm text-muted-foreground">{l.address}</p>
                <p className="text-xs text-muted-foreground mt-1">{l.timezone}{l.phone && ` · ${l.phone}`} · {l.appointments} appointment series</p>
              </div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => apiFetch(`/api/locations/${l.id}`, "PATCH", { active: !l.active }), l.active ? "Deactivated" : "Reactivated")}>
                {l.active ? "Deactivate" : "Reactivate"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <form
        onSubmit={async (e) => { e.preventDefault(); if (await run(() => apiFetch("/api/locations", "POST", f), "Location added")) setF(empty) }}
        className="bg-card border border-border rounded-xl p-5 grid gap-3 sm:grid-cols-2"
      >
        <p className="sm:col-span-2 text-sm font-semibold flex items-center gap-2"><Plus className="w-4 h-4" /> Add location</p>
        <Input aria-label="Name" required placeholder="Name (e.g. Downtown Clinic)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input aria-label="Phone" placeholder="Phone (optional)" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <Input aria-label="Address" required placeholder="Street, city, state ZIP" className="sm:col-span-2" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        <select aria-label="Time zone" value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })} className="rounded-lg border border-border bg-card px-2 py-2 text-sm">
          {ZONES.map((z) => <option key={z}>{z}</option>)}
        </select>
        <Button type="submit" disabled={busy}>Add location</Button>
      </form>
    </div>
  )
}
