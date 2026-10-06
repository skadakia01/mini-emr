"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { apiFetch } from "@/lib/client-fetch"

export default function CancelVisitButton({ appointmentId, occurrenceAt, label }: { appointmentId: number; occurrenceAt: string; label: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function cancel() {
    if (!confirm(`Cancel your visit on ${label}? This only cancels this one date.`)) return
    setBusy(true)
    try {
      await apiFetch("/api/portal/appointments/cancel", "POST", { appointmentId, occurrenceAt })
      toast.success("Visit cancelled")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <button
      onClick={cancel}
      disabled={busy}
      className="text-xs font-medium text-muted-foreground hover:text-red-600 underline-offset-2 hover:underline disabled:opacity-50"
    >
      {busy ? "Cancelling…" : "Cancel visit"}
    </button>
  )
}
