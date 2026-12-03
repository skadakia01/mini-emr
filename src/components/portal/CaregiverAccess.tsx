"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

export type ProxyRow = { id: number; name: string; email?: string; relationship: string }

/** Used in the patient profile (endpoint /api/portal/proxies) and the staff chart (/api/patients/:id/proxies). */
export default function CaregiverAccess({ rows, createUrl, revokeBase, canGrant, labels }: {
  rows: ProxyRow[]; createUrl: string; revokeBase: string; canGrant: boolean
  labels: { none: string; add: string; email: string; relationship: string; revoke: string }
}) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [relationship, setRelationship] = useState("")
  const [busy, setBusy] = useState(false)
  async function run(fn: () => Promise<unknown>, ok: string, after?: () => void) {
    setBusy(true)
    try { await fn(); toast.success(ok); after?.(); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }
  return (
    <div className="space-y-3">
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{labels.none}</p> : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="flex-1"><strong>{r.name}</strong> · {r.relationship}{r.email && <span className="text-muted-foreground"> · {r.email}</span>}</span>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm(`${labels.revoke}: ${r.name}?`) && run(() => apiFetch(`${revokeBase}${r.id}`, "DELETE"), labels.revoke)}>{labels.revoke}</Button>
            </li>
          ))}
        </ul>
      )}
      {canGrant && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => { e.preventDefault(); run(() => apiFetch(createUrl, "POST", { email, relationship }), labels.add, () => { setEmail(""); setRelationship("") }) }}
        >
          <Input type="email" required placeholder={labels.email} aria-label={labels.email} value={email} onChange={(e) => setEmail(e.target.value)} className="w-60" />
          <Input required placeholder={labels.relationship} aria-label={labels.relationship} list="relationships" value={relationship} onChange={(e) => setRelationship(e.target.value)} className="w-44" />
          <datalist id="relationships">{["Parent", "Guardian", "Spouse", "Adult child", "Caregiver"].map((r) => <option key={r} value={r} />)}</datalist>
          <Button type="submit" size="sm" disabled={busy}>{labels.add}</Button>
        </form>
      )}
    </div>
  )
}
