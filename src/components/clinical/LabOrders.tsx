"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format, differenceInDays } from "date-fns"
import { toast } from "sonner"
import { FlaskConical, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"
import { COMMON_LAB_TESTS, LAB_OVERDUE_DAYS, ORDER_STATUS } from "@/config/lab-tests"

export type LabOrderRow = {
  id: number; tests: string[]; diagnosisCodes: string[]; stat: boolean; instructions: string | null
  status: "ORDERED" | "COLLECTED" | "RESULTED" | "CANCELLED"; createdAt: string; collectedAt: string | null; resultedAt: string | null
  orderedBy: { name: string }
}


export default function LabOrders({ patientId, orders, canOrder, canWrite }: { patientId: number; orders: LabOrderRow[]; canOrder: boolean; canWrite: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [tests, setTests] = useState<string[]>([])
  const [custom, setCustom] = useState("")
  const [dx, setDx] = useState("")
  const [stat, setStat] = useState(false)
  const [instructions, setInstructions] = useState("")

  async function run(fn: () => Promise<unknown>, ok: string, after?: () => void) {
    setBusy(true)
    try { await fn(); toast.success(ok); after?.(); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }
  const toggle = (t: string) => setTests(tests.includes(t) ? tests.filter((x) => x !== t) : [...tests, t])
  const allTests = [...tests, ...custom.split(",").map((s) => s.trim()).filter(Boolean)]

  return (
    <section className="bg-card border border-border rounded-xl shadow-sm">
      <div className="px-5 py-4 border-b border-border flex items-center gap-2">
        <FlaskConical className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Lab orders</h3>
        {canOrder && !open && <Button size="sm" variant="outline" className="ml-auto" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Order labs</Button>}
      </div>

      {open && (
        <form
          className="px-5 py-4 border-b border-border space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(
              () => apiFetch(`/api/patients/${patientId}/lab-orders`, "POST", {
                tests: allTests, stat, instructions,
                diagnosisCodes: dx.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean),
              }),
              "Labs ordered",
              () => { setOpen(false); setTests([]); setCustom(""); setDx(""); setStat(false); setInstructions("") },
            )
          }}
        >
          <fieldset>
            <legend className="text-xs font-semibold mb-2">Tests</legend>
            <div className="grid sm:grid-cols-2 gap-1.5">
              {COMMON_LAB_TESTS.map((t) => (
                <label key={t.name} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tests.includes(t.name)} onChange={() => toggle(t.name)} /> {t.name}</label>
              ))}
            </div>
          </fieldset>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label htmlFor="lo-custom" className="block text-xs font-semibold mb-1">Other tests <span className="font-normal text-muted-foreground">(comma-separated)</span></label><Input id="lo-custom" value={custom} onChange={(e) => setCustom(e.target.value)} /></div>
            <div><label htmlFor="lo-dx" className="block text-xs font-semibold mb-1">Diagnosis codes (ICD-10)</label><Input id="lo-dx" placeholder="E11.9, I10" value={dx} onChange={(e) => setDx(e.target.value)} /></div>
          </div>
          <div><label htmlFor="lo-ins" className="block text-xs font-semibold mb-1">Patient instructions</label><Input id="lo-ins" maxLength={500} placeholder="e.g. Fast for 12 hours before the draw" value={instructions} onChange={(e) => setInstructions(e.target.value)} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={stat} onChange={(e) => setStat(e.target.checked)} /> STAT</label>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || allTests.length === 0}>Place order</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {orders.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No lab orders.</p>
      ) : (
        <ul className="divide-y divide-border">
          {orders.map((o) => {
            const overdue = (o.status === "ORDERED" || o.status === "COLLECTED") && differenceInDays(new Date(), new Date(o.createdAt)) > LAB_OVERDUE_DAYS
            return (
              <li key={o.id} className="px-5 py-3 flex flex-wrap items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {o.stat && <span className="mr-2 rounded-full bg-red-50 dark:bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">STAT</span>}
                    {o.tests.join(", ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {o.orderedBy.name} · {format(new Date(o.createdAt), "MMM d, yyyy")}
                    {o.diagnosisCodes.length > 0 && ` · ${o.diagnosisCodes.join(", ")}`}
                    {o.collectedAt && ` · collected ${format(new Date(o.collectedAt), "MMM d")}`}
                    {o.resultedAt && ` · resulted ${format(new Date(o.resultedAt), "MMM d")}`}
                    {overdue && <span className="text-red-600 dark:text-red-400 font-medium"> · overdue</span>}
                  </p>
                  {o.instructions && <p className="text-xs text-foreground/70 mt-0.5">{o.instructions}</p>}
                </div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ORDER_STATUS[o.status].cls}`}>{ORDER_STATUS[o.status].label}</span>
                {canWrite && o.status === "ORDERED" && <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => apiFetch(`/api/lab-orders/${o.id}`, "PATCH", { action: "collected" }), "Marked collected")}>Collected</Button>}
                {canOrder && (o.status === "ORDERED" || o.status === "COLLECTED") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm("Cancel this order?") && run(() => apiFetch(`/api/lab-orders/${o.id}`, "PATCH", { action: "cancel" }), "Order cancelled")}>Cancel</Button>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
