"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiFetch } from "@/lib/client-fetch"

export default function BookSlotButton({ providerId, start, visitType, timeLabel, summary, labels }: {
  providerId: number; start: string; visitType: "IN_PERSON" | "TELEHEALTH"; timeLabel: string; summary: string
  labels: { confirmTitle: string; reason: string; reasonHint: string; confirm: string; cancel: string }
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium tabular-nums hover:border-primary hover:bg-primary/5 hover:text-primary transition-colors">
        {timeLabel}
      </button>
      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{labels.confirmTitle}</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground">{summary}</p>
          <div>
            <label htmlFor="book-reason" className="block text-sm font-medium mb-1.5">{labels.reason}</label>
            <textarea id="book-reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm" />
            <p className="mt-1 text-xs text-muted-foreground">{labels.reasonHint}</p>
          </div>
          <div className="flex gap-2">
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await apiFetch("/api/portal/appointments", "POST", { providerId, start, visitType, reason })
                  router.push("/appointments?booked=1")
                  router.refresh()
                } catch (err) {
                  toast.error((err as Error).message)
                  setBusy(false)
                  router.refresh() // the slot may be gone
                }
              }}
            >
              {labels.confirm}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>{labels.cancel}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
