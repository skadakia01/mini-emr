"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CreditCard, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"
import type { SavedCard } from "@/lib/stripe"

export default function SavedCards({ cards }: { cards: SavedCard[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <div className="space-y-3">
      {cards.length === 0 ? <p className="text-sm text-muted-foreground">No saved cards. Save one to pay in one click or set up a payment plan.</p> : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {cards.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <CreditCard className="w-4 h-4 text-muted-foreground" aria-hidden />
              <span className="flex-1 capitalize">{c.brand} ending {c.last4} <span className="text-muted-foreground normal-case">· expires {String(c.expMonth).padStart(2, "0")}/{c.expYear}</span></span>
              <button
                aria-label={`Remove card ending ${c.last4}`}
                disabled={busy}
                onClick={async () => {
                  if (!confirm(`Remove the card ending ${c.last4}?`)) return
                  setBusy(true)
                  try { await apiFetch(`/api/portal/cards/${c.id}`, "DELETE"); toast.success("Card removed"); router.refresh() }
                  catch (err) { toast.error((err as Error).message) }
                  finally { setBusy(false) }
                }}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try { const { data } = await apiFetch<{ data: { url: string } }>("/api/portal/cards", "POST"); window.location.assign(data.url) }
          catch (err) { toast.error((err as Error).message); setBusy(false) }
        }}
      >
        <Plus className="w-4 h-4" /> Save a card
      </Button>
    </div>
  )
}
