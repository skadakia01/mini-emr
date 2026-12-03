"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"
import type { SavedCard } from "@/lib/stripe"

const money = (c: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100)

/** Pay the balance with a saved card, or split it into monthly installments. */
export default function SavedCardPayment({ invoiceId, balanceCents, cards, minInstallmentCents }: { invoiceId: number; balanceCents: number; cards: SavedCard[]; minInstallmentCents: number }) {
  const router = useRouter()
  const [card, setCard] = useState(cards[0]?.id ?? "")
  const [installments, setInstallments] = useState(3)
  const [busy, setBusy] = useState(false)
  const maxInstallments = Math.min(12, Math.floor(balanceCents / minInstallmentCents))
  async function run(url: string, body: object, ok: string) {
    setBusy(true)
    try { await apiFetch(url, "POST", body); toast.success(ok); router.refresh() }
    catch (err) { toast.error((err as Error).message) }
    finally { setBusy(false) }
  }
  const select = "rounded-lg border border-border bg-card px-2 py-1.5 text-sm"
  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <label className="flex flex-wrap items-center gap-2 text-sm">Saved card
        <select value={card} onChange={(e) => setCard(e.target.value)} className={select}>
          {cards.map((c) => <option key={c.id} value={c.id}>{c.brand} •••• {c.last4}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy || !card} onClick={() => confirm(`Charge ${money(balanceCents)} to this card now?`) && run(`/api/portal/invoices/${invoiceId}/pay-saved`, { paymentMethodId: card }, "Payment received. Thank you!")}>
          Pay {money(balanceCents)} now
        </Button>
        {maxInstallments >= 2 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">or</span>
            <select aria-label="Number of monthly payments" value={installments} onChange={(e) => setInstallments(Number(e.target.value))} className={select}>
              {Array.from({ length: maxInstallments - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n} monthly payments of {money(Math.ceil(balanceCents / n))}</option>)}
            </select>
            <Button variant="outline" disabled={busy || !card} onClick={() => confirm(`Set up ${installments} monthly payments? The first (${money(Math.ceil(balanceCents / installments))}) is charged today.`) && run(`/api/portal/invoices/${invoiceId}/plan`, { installments, paymentMethodId: card }, "Payment plan set up")}>
              Set up plan
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
