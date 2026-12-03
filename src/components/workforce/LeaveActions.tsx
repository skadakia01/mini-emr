"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"

export default function LeaveActions({ id, canDecide, canCancel }: { id: number; canDecide: boolean; canCancel: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  async function act(action: "approve" | "deny" | "cancel") {
    let note: string | null = null
    if (action === "deny") {
      note = prompt("Reason (shown to the requester, optional):", "")
      if (note === null) return
    } else if (action === "cancel" && !confirm("Cancel this time-off request?")) return
    setBusy(true)
    try {
      await apiFetch(`/api/leave/${id}`, "PATCH", { action, note })
      toast.success(action === "approve" ? "Approved" : action === "deny" ? "Denied" : "Cancelled")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {canDecide && <Button size="sm" disabled={busy} onClick={() => act("approve")}>Approve</Button>}
      {canDecide && <Button size="sm" variant="outline" disabled={busy} onClick={() => act("deny")}>Deny</Button>}
      {canCancel && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act("cancel")}>Cancel</Button>}
    </div>
  )
}
