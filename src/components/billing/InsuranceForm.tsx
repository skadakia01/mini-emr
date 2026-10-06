"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

export default function InsuranceForm({ endpoint }: { endpoint: string }) {
  const router = useRouter()
  const empty = { payerName: "", planName: "", memberId: "", groupNumber: "", subscriberName: "", relationship: "SELF", isPrimary: true }
  const [f, setF] = useState(empty)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!open) return <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Add insurance</Button>

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try { await apiFetch(endpoint, "POST", f); toast.success("Insurance added"); setF(empty); setOpen(false); router.refresh() }
        catch (err) { toast.error((err as Error).message) }
        finally { setBusy(false) }
      }}
      className="rounded-xl border border-border bg-card p-4 grid gap-2 sm:grid-cols-3"
    >
      <Input aria-label="Insurance company" required placeholder="Insurance company" value={f.payerName} onChange={(e) => setF({ ...f, payerName: e.target.value })} />
      <Input aria-label="Plan" placeholder="Plan (optional)" value={f.planName} onChange={(e) => setF({ ...f, planName: e.target.value })} />
      <Input aria-label="Member ID" required placeholder="Member ID" value={f.memberId} onChange={(e) => setF({ ...f, memberId: e.target.value })} />
      <Input aria-label="Group number" placeholder="Group # (optional)" value={f.groupNumber} onChange={(e) => setF({ ...f, groupNumber: e.target.value })} />
      <Input aria-label="Subscriber name" placeholder="Subscriber name (if not you)" value={f.subscriberName} onChange={(e) => setF({ ...f, subscriberName: e.target.value })} />
      <div className="flex gap-2">
        <select aria-label="Relationship to subscriber" value={f.relationship} onChange={(e) => setF({ ...f, relationship: e.target.value })} className="flex-1 rounded-lg border border-border bg-card px-2 text-sm">
          <option value="SELF">Self</option><option value="SPOUSE">Spouse</option><option value="CHILD">Child</option><option value="OTHER">Other</option>
        </select>
        <select aria-label="Coverage order" value={f.isPrimary ? "1" : "0"} onChange={(e) => setF({ ...f, isPrimary: e.target.value === "1" })} className="flex-1 rounded-lg border border-border bg-card px-2 text-sm">
          <option value="1">Primary</option><option value="0">Secondary</option>
        </select>
      </div>
      <div className="sm:col-span-3 flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>Save</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  )
}
