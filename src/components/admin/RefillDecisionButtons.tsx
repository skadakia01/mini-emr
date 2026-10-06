"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, X } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function RefillDecisionButtons({ id }: { id: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function decide(status: "APPROVED" | "DENIED") {
    setBusy(true)
    try {
      await apiFetch(`/api/refill-requests/${id}`, "PATCH", { status })
      toast.success(status === "APPROVED" ? "Refill approved" : "Refill denied")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
      setBusy(false)
    }
  }

  const base = "inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors disabled:opacity-50"
  return (
    <div className="flex gap-2">
      <button disabled={busy} onClick={() => decide("APPROVED")} className={`${base} border-green-200 dark:border-green-500/30 text-green-700 dark:text-green-300 hover:bg-green-50 dark:hover:bg-green-500/15`}>
        <Check className="w-3.5 h-3.5" /> Approve
      </button>
      <button disabled={busy} onClick={() => decide("DENIED")} className={`${base} border-border text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15`}>
        <X className="w-3.5 h-3.5" /> Deny
      </button>
    </div>
  )
}
