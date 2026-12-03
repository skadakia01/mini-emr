"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCheck } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function ReviewDocumentButton({ id, name }: { id: number; name: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <button
      disabled={busy}
      aria-label={`Mark ${name} as reviewed`}
      onClick={async () => {
        setBusy(true)
        try { await apiFetch(`/api/documents/${id}`, "PATCH", { reviewed: true }); toast.success("Marked reviewed"); router.refresh() }
        catch (err) { toast.error((err as Error).message) }
        finally { setBusy(false) }
      }}
      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
    >
      <CheckCheck className="w-3.5 h-3.5" /> Reviewed
    </button>
  )
}
