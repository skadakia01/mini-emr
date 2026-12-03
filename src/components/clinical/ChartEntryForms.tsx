"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/client-fetch"

function useSubmit(endpoint: string, ok: string) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  async function submit(body: unknown, reset: () => void) {
    setBusy(true)
    try {
      await apiFetch(endpoint, "POST", body)
      toast.success(ok)
      reset()
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, submit }
}

const num = (s: string) => (s.trim() === "" ? null : Number(s))

export function VitalsForm({ patientId }: { patientId: number }) {
  const { busy, submit } = useSubmit(`/api/patients/${patientId}/vitals`, "Vitals recorded")
  const empty = { systolic: "", diastolic: "", heartRate: "", temperatureC: "", weightKg: "", heightCm: "", spo2: "" }
  const [v, setV] = useState(empty)
  const fields: [keyof typeof empty, string, string][] = [
    ["systolic", "Systolic", "mmHg"], ["diastolic", "Diastolic", "mmHg"], ["heartRate", "Heart rate", "bpm"], ["spo2", "SpO₂", "%"],
    ["temperatureC", "Temperature", "°C"], ["weightKg", "Weight", "kg"], ["heightCm", "Height", "cm"],
  ]
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(Object.fromEntries(Object.entries(v).map(([k, s]) => [k, num(s)])), () => setV(empty))
      }}
      className="bg-card border border-border rounded-xl p-4 space-y-3"
    >
      <p className="text-sm font-semibold text-foreground">Record vitals</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {fields.map(([k, label, unit]) => (
          <div key={k} className="space-y-1">
            <Label htmlFor={`v-${k}`} className="text-xs">{label} <span className="text-muted-foreground font-normal">({unit})</span></Label>
            <Input id={`v-${k}`} type="number" inputMode="decimal" step="any" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <Button type="submit" size="sm" disabled={busy || Object.values(v).every((s) => !s)}>Save vitals</Button>
    </form>
  )
}

export function LabForm({ patientId, orders = [] }: { patientId: number; orders?: { id: number; tests: string[] }[] }) {
  const { busy, submit } = useSubmit(`/api/patients/${patientId}/labs`, "Result added")
  const empty = { testName: "", value: "", unit: "", refLow: "", refHigh: "", collectedAt: "", note: "", labOrderId: "" }
  const [l, setL] = useState(empty)
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setL({ ...l, [k]: e.target.value })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(
          { ...l, value: Number(l.value), refLow: num(l.refLow), refHigh: num(l.refHigh), collectedAt: l.collectedAt || new Date().toISOString(), labOrderId: l.labOrderId ? Number(l.labOrderId) : null },
          () => setL(empty),
        )
      }}
      className="bg-card border border-border rounded-xl p-4 space-y-3"
    >
      <p className="text-sm font-semibold text-foreground">Add lab result</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="space-y-1 col-span-2"><Label htmlFor="l-test" className="text-xs">Test</Label><Input id="l-test" required placeholder="e.g. HbA1c" value={l.testName} onChange={set("testName")} /></div>
        <div className="space-y-1"><Label htmlFor="l-val" className="text-xs">Value</Label><Input id="l-val" required type="number" step="any" value={l.value} onChange={set("value")} /></div>
        <div className="space-y-1"><Label htmlFor="l-unit" className="text-xs">Unit</Label><Input id="l-unit" required placeholder="%" value={l.unit} onChange={set("unit")} /></div>
        <div className="space-y-1"><Label htmlFor="l-lo" className="text-xs">Ref low</Label><Input id="l-lo" type="number" step="any" value={l.refLow} onChange={set("refLow")} /></div>
        <div className="space-y-1"><Label htmlFor="l-hi" className="text-xs">Ref high</Label><Input id="l-hi" type="number" step="any" value={l.refHigh} onChange={set("refHigh")} /></div>
        <div className="space-y-1 col-span-2"><Label htmlFor="l-date" className="text-xs">Collected</Label><Input id="l-date" type="date" value={l.collectedAt} onChange={set("collectedAt")} /></div>
        <div className="space-y-1 col-span-2 sm:col-span-3 lg:col-span-4"><Label htmlFor="l-note" className="text-xs">Note (optional)</Label><Input id="l-note" maxLength={500} value={l.note} onChange={set("note")} /></div>
        {orders.length > 0 && (
          <div className="space-y-1 col-span-2 sm:col-span-3 lg:col-span-6">
            <Label htmlFor="l-order" className="text-xs">For order (marks it resulted)</Label>
            <select id="l-order" value={l.labOrderId} onChange={set("labOrderId")} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm">
              <option value="">Not linked to an order</option>
              {orders.map((o) => <option key={o.id} value={o.id}>#{o.id}: {o.tests.join(", ")}</option>)}
            </select>
          </div>
        )}
      </div>
      <Button type="submit" size="sm" disabled={busy}>Add result</Button>
    </form>
  )
}

export function ProblemForm({ patientId }: { patientId: number }) {
  const { busy, submit } = useSubmit(`/api/patients/${patientId}/problems`, "Problem added")
  const [p, setP] = useState({ code: "", description: "", onsetDate: "" })
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit(p, () => setP({ code: "", description: "", onsetDate: "" })) }}
      className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-3 border-t border-border"
    >
      <Input aria-label="ICD-10 code" placeholder="ICD-10 (e.g. E11.9)" value={p.code} onChange={(e) => setP({ ...p, code: e.target.value })} className="sm:col-span-1" />
      <Input aria-label="Description" required placeholder="Description" value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} className="col-span-2 sm:col-span-3" />
      <Input aria-label="Onset date" type="date" value={p.onsetDate} onChange={(e) => setP({ ...p, onsetDate: e.target.value })} />
      <Button type="submit" size="sm" disabled={busy || !p.description.trim()} className="h-9">Add</Button>
    </form>
  )
}
