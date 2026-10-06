"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

// Common vaccines with their CDC CVX codes, to save typing.
const COMMON = [
  ["Influenza, seasonal (injectable)", "141"], ["COVID-19, mRNA", "213"], ["Tdap", "115"], ["Td (adult)", "139"],
  ["Hepatitis B, adult", "43"], ["Pneumococcal conjugate PCV20", "216"], ["Zoster recombinant (Shingrix)", "187"], ["MMR", "03"],
] as const

export default function ImmunizationForm({ patientId }: { patientId: number }) {
  const router = useRouter()
  const empty = { vaccine: "", cvxCode: "", administeredAt: "", doseNumber: "", lotNumber: "", site: "" }
  const [f, setF] = useState(empty)
  const [busy, setBusy] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await apiFetch(`/api/patients/${patientId}/immunizations`, "POST", {
            ...f, administeredAt: f.administeredAt || new Date().toISOString(), doseNumber: f.doseNumber ? Number(f.doseNumber) : null,
          })
          toast.success("Immunization recorded"); setF(empty); router.refresh()
        } catch (err) { toast.error((err as Error).message) }
        finally { setBusy(false) }
      }}
      className="mt-3 pt-3 border-t border-border grid grid-cols-2 sm:grid-cols-6 gap-2"
    >
      <select
        aria-label="Common vaccines"
        className="col-span-2 sm:col-span-6 rounded-lg border border-border bg-card px-2 py-2 text-sm"
        value=""
        onChange={(e) => { const c = COMMON.find(([n]) => n === e.target.value); if (c) setF({ ...f, vaccine: c[0], cvxCode: c[1] }) }}
      >
        <option value="">Pick a common vaccine…</option>
        {COMMON.map(([n, c]) => <option key={c} value={n}>{n} (CVX {c})</option>)}
      </select>
      <Input aria-label="Vaccine" required placeholder="Vaccine" className="col-span-2" value={f.vaccine} onChange={(e) => setF({ ...f, vaccine: e.target.value })} />
      <Input aria-label="CVX code" placeholder="CVX" value={f.cvxCode} onChange={(e) => setF({ ...f, cvxCode: e.target.value })} />
      <Input aria-label="Date given" type="date" value={f.administeredAt} onChange={(e) => setF({ ...f, administeredAt: e.target.value })} />
      <Input aria-label="Dose number" type="number" min={1} placeholder="Dose #" value={f.doseNumber} onChange={(e) => setF({ ...f, doseNumber: e.target.value })} />
      <Input aria-label="Lot number" placeholder="Lot #" value={f.lotNumber} onChange={(e) => setF({ ...f, lotNumber: e.target.value })} />
      <Input aria-label="Site" placeholder="Site (e.g. left deltoid)" className="col-span-2 sm:col-span-5" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} />
      <Button type="submit" size="sm" disabled={busy || !f.vaccine.trim()} className="h-9">Record</Button>
    </form>
  )
}
