"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { MessageSquarePlus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/client-fetch"

/** Starts a conversation. Staff pass `patientId`; patients don't. */
export default function NewThreadButton({
  endpoint, threadHref, patientId, label = "New message", className = "",
}: { endpoint: string; threadHref: string; patientId?: number; label?: string; className?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const { data } = await apiFetch<{ data: { id: number } }>(endpoint, "POST", { subject, body, ...(patientId && { patientId }) })
      setOpen(false)
      setSubject(""); setBody("")
      router.push(`${threadHref}/${data.id}`)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={`inline-flex items-center gap-2 text-sm font-semibold ${className}`}>
        <MessageSquarePlus className="w-4 h-4" /> {label}
      </button>
      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nt-subject">Subject</Label>
              <Input id="nt-subject" required maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nt-body">Message</Label>
              <textarea
                id="nt-body"
                required
                rows={6}
                maxLength={5000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {!patientId && <p className="text-xs text-muted-foreground">For emergencies, call 911. Messages are answered during office hours.</p>}
            </div>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Send message"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
