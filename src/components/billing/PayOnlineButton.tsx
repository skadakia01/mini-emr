"use client"

import { useState } from "react"
import { toast } from "sonner"
import { CreditCard, Lock } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function PayOnlineButton({ invoiceId, label }: { invoiceId: number; label: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="space-y-1">
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            const { data } = await apiFetch<{ data: { url: string } }>(`/api/portal/invoices/${invoiceId}/checkout`, "POST")
            location.assign(data.url) // Stripe-hosted page
          } catch (err) {
            toast.error((err as Error).message)
            setBusy(false)
          }
        }}
        className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
      >
        <CreditCard className="w-4 h-4" /> {busy ? "Opening secure checkout…" : label}
      </button>
      <p className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="w-3 h-3" /> Card details are handled by Stripe and never reach our servers.</p>
    </div>
  )
}
