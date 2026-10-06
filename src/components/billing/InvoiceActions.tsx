"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

export default function InvoiceActions({ id, status, balanceCents }: { id: number; status: "DRAFT" | "OPEN" | "PAID" | "VOID"; balanceCents: number }) {
  const router = useRouter()
  const [amount, setAmount] = useState((balanceCents / 100).toFixed(2))
  const [method, setMethod] = useState("CARD")
  const [reference, setReference] = useState("")
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try { await fn(); toast.success(ok); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }

  return (
    <div className="print:hidden space-y-4">
      <div className="flex flex-wrap gap-2">
        {status === "DRAFT" && <Button disabled={busy} onClick={() => run(() => apiFetch(`/api/invoices/${id}`, "PATCH", { action: "issue" }), "Invoice issued")}>Issue invoice</Button>}
        {(status === "DRAFT" || status === "OPEN") && (
          <Button variant="outline" disabled={busy} onClick={() => confirm("Void this invoice?") && run(() => apiFetch(`/api/invoices/${id}`, "PATCH", { action: "void" }), "Invoice voided")}>Void</Button>
        )}
        <Button variant="outline" onClick={() => window.print()}>Print statement</Button>
      </div>
      {status === "OPEN" && balanceCents > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(() => apiFetch(`/api/invoices/${id}/payments`, "POST", { amountCents: Math.round(Number(amount) * 100), method, reference }), "Payment recorded")
          }}
          className="bg-card border border-border rounded-xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end"
        >
          <p className="col-span-2 sm:col-span-5 text-sm font-semibold">Record payment</p>
          <label className="text-xs space-y-1 col-span-1">Amount (USD)<Input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label className="text-xs space-y-1">Method
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-lg border border-border bg-card px-2 py-2 text-sm">
              {["CARD", "CASH", "CHECK", "INSURANCE", "OTHER"].map((m) => <option key={m} value={m}>{m.charAt(0) + m.slice(1).toLowerCase()}</option>)}
            </select>
          </label>
          <label className="text-xs space-y-1 col-span-2 sm:col-span-2">Reference (optional)<Input placeholder="Check #, EOB #, last 4…" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
          <Button type="submit" disabled={busy}>Record</Button>
        </form>
      )}
    </div>
  )
}
