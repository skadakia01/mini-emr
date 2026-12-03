"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"
import { LEAVE_LABEL } from "@/lib/workforce"


export default function LeaveRequestForm({ earliest, today }: { earliest: string; today: string }) {
  const router = useRouter()
  const [type, setType] = useState<keyof typeof LEAVE_LABEL>("PTO")
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const min = type === "SICK" ? today : earliest
  const field = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await apiFetch("/api/leave", "POST", { type, startDate: start, endDate: end || start, reason })
          toast.success("Request sent to your manager")
          setStart(""); setEnd(""); setReason("")
          router.refresh()
        } catch (err) {
          toast.error((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div>
        <label htmlFor="leave-type" className="block text-xs font-semibold mb-1">Type</label>
        <select id="leave-type" value={type} onChange={(e) => setType(e.target.value as keyof typeof LEAVE_LABEL)} className={field}>
          {Object.entries(LEAVE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="leave-start" className="block text-xs font-semibold mb-1">First day</label>
          <Input id="leave-start" type="date" required min={min} value={start} onChange={(e) => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value) }} />
        </div>
        <div>
          <label htmlFor="leave-end" className="block text-xs font-semibold mb-1">Last day</label>
          <Input id="leave-end" type="date" required min={start || min} value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="leave-reason" className="block text-xs font-semibold mb-1">Note for your manager <span className="font-normal text-muted-foreground">(optional)</span></label>
        <Input id="leave-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <p className="text-xs text-muted-foreground">
        {type === "SICK" ? "Sick leave can start today." : `Planned time off needs 14 days' notice: the earliest first day is ${earliest}.`} Weekends aren&apos;t counted.
      </p>
      <Button type="submit" disabled={busy || !start} className="w-full">Request time off</Button>
    </form>
  )
}
