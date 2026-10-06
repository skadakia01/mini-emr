"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Receipt, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FEE_SCHEDULE } from "@/config/fee-schedule"
import { apiFetch } from "@/lib/client-fetch"
import { formatCents } from "@/lib/billing"

type Line = { code: string; description: string; quantity: number; unitPriceCents: number }

export default function NewInvoiceButton({ patientId }: { patientId: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [lines, setLines] = useState<Line[]>([])
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)
  const total = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0)
  const set = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  async function save(issue: boolean) {
    setBusy(true)
    try {
      const { data } = await apiFetch<{ data: { id: number } }>("/api/invoices", "POST", { patientId, lines, notes, issue })
      toast.success(issue ? "Invoice issued" : "Draft saved")
      setOpen(false); setLines([]); setNotes("")
      router.push(`/admin/billing/${data.id}`)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Receipt className="w-4 h-4" /> New invoice</Button>
      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>New invoice</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <select
              aria-label="Add a service from the fee schedule"
              value=""
              onChange={(e) => {
                const f = FEE_SCHEDULE.find((x) => x.code === e.target.value)
                if (f) setLines([...lines, { code: f.code, description: f.description, quantity: 1, unitPriceCents: f.priceCents }])
              }}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"
            >
              <option value="">+ Add service from fee schedule…</option>
              {FEE_SCHEDULE.map((f) => <option key={f.code} value={f.code}>{f.code} · {f.description} · {formatCents(f.priceCents)}</option>)}
            </select>
            {lines.length > 0 && (
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <Input aria-label="Code" className="col-span-2 font-mono text-xs" value={l.code} onChange={(e) => set(i, { code: e.target.value })} />
                    <Input aria-label="Description" className="col-span-5" value={l.description} onChange={(e) => set(i, { description: e.target.value })} />
                    <Input aria-label="Quantity" className="col-span-1" type="number" min={1} value={l.quantity} onChange={(e) => set(i, { quantity: Math.max(1, Number(e.target.value) || 1) })} />
                    <Input aria-label="Unit price (USD)" className="col-span-3" type="number" min={0} step="0.01" value={(l.unitPriceCents / 100).toFixed(2)} onChange={(e) => set(i, { unitPriceCents: Math.round(Number(e.target.value) * 100) || 0 })} />
                    <button aria-label="Remove line" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="col-span-1 p-2 text-muted-foreground hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => setLines([...lines, { code: "", description: "", quantity: 1, unitPriceCents: 0 }])} className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              <Plus className="w-4 h-4" /> Custom line
            </button>
            <textarea aria-label="Notes" placeholder="Notes (optional, shown on the statement)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm" />
            <div className="flex items-center gap-2 border-t border-border pt-4">
              <p className="mr-auto text-sm">Total <span className="font-bold tabular-nums">{formatCents(total)}</span></p>
              <Button variant="outline" disabled={busy || !lines.length} onClick={() => save(false)}>Save draft</Button>
              <Button disabled={busy || !lines.length} onClick={() => save(true)}>Issue invoice</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
