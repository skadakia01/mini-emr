"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

function useRun() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true)
    try { await fn(); toast.success(ok); router.refresh(); return true } catch (err) { toast.error((err as Error).message); return false } finally { setBusy(false) }
  }
  return { busy, run }
}

export function CreateClaimForm({ invoiceId, policies, suggestedDx }: { invoiceId: number; policies: { id: number; payerName: string; memberId: string; payerId: string | null }[]; suggestedDx: string[] }) {
  const { busy, run } = useRun()
  const [policyId, setPolicyId] = useState(String(policies[0]?.id ?? ""))
  const [dx, setDx] = useState(suggestedDx.join(", "))
  const [pos, setPos] = useState("11")
  if (!policies.length) return <p className="text-sm text-muted-foreground">Add an insurance policy to this patient to file a claim.</p>
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(() => apiFetch("/api/claims", "POST", { invoiceId, policyId: Number(policyId), placeOfService: pos, diagnosisCodes: dx.split(/[\s,]+/).filter(Boolean) }), "Claim created")
      }}
      className="grid gap-2 sm:grid-cols-6 border-t border-border pt-4"
    >
      <p className="sm:col-span-6 text-sm font-medium">New claim</p>
      <select aria-label="Insurance" value={policyId} onChange={(e) => setPolicyId(e.target.value)} className="sm:col-span-2 rounded-lg border border-border bg-card px-2 py-2 text-sm">
        {policies.map((p) => <option key={p.id} value={p.id}>{p.payerName} · {p.memberId}{p.payerId ? "" : " (no payer ID)"}</option>)}
      </select>
      <Input aria-label="Diagnosis codes" placeholder="ICD-10 codes, e.g. I10, E11.9" value={dx} onChange={(e) => setDx(e.target.value)} className="sm:col-span-2" />
      <select aria-label="Place of service" value={pos} onChange={(e) => setPos(e.target.value)} className="rounded-lg border border-border bg-card px-2 py-2 text-sm">
        <option value="11">11 · Office</option><option value="10">10 · Telehealth (home)</option><option value="02">02 · Telehealth (other)</option>
      </select>
      <Button type="submit" size="sm" disabled={busy || !dx.trim()} className="h-9">Create claim</Button>
    </form>
  )
}

export function ClaimActions({ id, status }: { id: number; status: string }) {
  const { busy, run } = useRun()
  const [mark, setMark] = useState("ACCEPTED")
  const [paid, setPaid] = useState("")
  const [msg, setMsg] = useState("")
  return (
    <div className="flex flex-wrap items-center gap-2">
      {(status === "DRAFT" || status === "REJECTED") && (
        <Button size="sm" disabled={busy} onClick={() => run(() => apiFetch(`/api/claims/${id}`, "PATCH", { action: "submit" }), "Claim submitted")}>
          {status === "REJECTED" ? "Resubmit" : "Submit"}
        </Button>
      )}
      {status !== "DRAFT" && status !== "PAID" && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => apiFetch(`/api/claims/${id}`, "PATCH", { action: "mark", status: mark, responseMessage: msg, paidCents: paid ? Math.round(Number(paid) * 100) : null }), "Claim updated")
          }}
        >
          <select aria-label="Payer response" value={mark} onChange={(e) => setMark(e.target.value)} className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs">
            <option value="ACCEPTED">Accepted</option><option value="PAID">Paid</option><option value="DENIED">Denied</option><option value="REJECTED">Rejected</option>
          </select>
          {mark === "PAID" && <Input aria-label="Amount paid" type="number" step="0.01" min="0" placeholder="Paid $" value={paid} onChange={(e) => setPaid(e.target.value)} className="h-8 w-24 text-xs" />}
          <Input aria-label="Note" placeholder="EOB / reason (optional)" value={msg} onChange={(e) => setMsg(e.target.value)} className="h-8 w-56 text-xs" />
          <Button size="sm" variant="outline" type="submit" disabled={busy}>Record response</Button>
        </form>
      )}
    </div>
  )
}
