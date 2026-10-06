"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { apiFetch } from "@/lib/client-fetch"

export default function ProblemStatusButton({ id, status }: { id: number; status: "ACTIVE" | "RESOLVED" }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const next = status === "ACTIVE" ? "RESOLVED" : "ACTIVE"
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await apiFetch(`/api/problems/${id}`, "PATCH", { status: next })
          toast.success(next === "RESOLVED" ? "Marked resolved" : "Reactivated")
          router.refresh()
        } catch (err) {
          toast.error((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
      className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50"
    >
      {next === "RESOLVED" ? "Resolve" : "Reactivate"}
    </button>
  )
}
