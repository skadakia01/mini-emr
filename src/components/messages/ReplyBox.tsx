"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Send } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export default function ReplyBox({ endpoint, placeholder = "Write a reply…" }: { endpoint: string; placeholder?: string }) {
  const router = useRouter()
  const [body, setBody] = useState("")
  const [busy, setBusy] = useState(false)

  async function send(e?: React.FormEvent) {
    e?.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    try {
      await apiFetch(endpoint, "POST", { body })
      setBody("")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={send} className="flex items-end gap-2 rounded-2xl border border-border bg-card p-2 focus-within:ring-2 focus-within:ring-ring">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send() }}
        rows={2}
        maxLength={5000}
        placeholder={placeholder}
        aria-label="Message"
        className="flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
      />
      <button
        type="submit"
        disabled={busy || !body.trim()}
        aria-label="Send"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        <Send className="w-4 h-4" /> <span className="hidden sm:inline">Send</span>
      </button>
    </form>
  )
}
