"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Trash2 } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function DeleteDocumentButton({ id, name }: { id: number; name: string }) {
  const router = useRouter()
  return (
    <button
      aria-label={`Delete ${name}`}
      onClick={async () => {
        if (!confirm(`Delete ${name}? This can't be undone.`)) return
        try { await apiFetch(`/api/documents/${id}`, "DELETE"); toast.success("Document deleted"); router.refresh() }
        catch (err) { toast.error((err as Error).message) }
      }}
      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  )
}
