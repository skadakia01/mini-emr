"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Trash2 } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function DeleteLabButton({ id, name }: { id: number; name: string }) {
  const router = useRouter()
  return (
    <button
      aria-label={`Delete ${name} result`}
      onClick={async () => {
        if (!confirm(`Delete this ${name} result? Use only for entry mistakes.`)) return
        try {
          await apiFetch(`/api/labs/${id}`, "DELETE")
          toast.success("Result deleted")
          router.refresh()
        } catch (err) {
          toast.error((err as Error).message)
        }
      }}
      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  )
}
