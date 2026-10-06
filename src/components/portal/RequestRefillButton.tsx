"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Send } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function RequestRefillButton({ prescriptionId, name }: { prescriptionId: number; name: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function request() {
    const note = prompt(`Request a refill of ${name}?\n\nOptional note for your care team:`)
    if (note === null) return // cancelled
    setBusy(true)
    try {
      await apiFetch("/api/portal/refill-requests", "POST", { prescriptionId, note })
      toast.success("Refill requested. Your care team will review it.")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <button
      onClick={request}
      disabled={busy}
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50"
    >
      <Send className="w-3.5 h-3.5" /> {busy ? "Sending…" : "Request refill"}
    </button>
  )
}
