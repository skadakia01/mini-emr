"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ListPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiFetch } from "@/lib/client-fetch"
import { ROLE_LABEL, type Role } from "@/config/roles"

export type StaffOption = { id: number; name: string; role: Role }

export default function NewTaskButton({ staff, patientId, patientName, size = "default" }: { staff: StaffOption[]; patientId?: number; patientName?: string; size?: "default" | "sm" }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState("")
  const [details, setDetails] = useState("")
  const [assignee, setAssignee] = useState("role:FRONT_DESK")
  const [dueAt, setDueAt] = useState("")
  const [urgent, setUrgent] = useState(false)
  const field = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const [kind, value] = assignee.split(":")
      await apiFetch("/api/tasks", "POST", {
        title, details, patientId: patientId ?? null, urgent, dueAt: dueAt ? new Date(`${dueAt}T17:00`).toISOString() : "",
        ...(kind === "staff" ? { assigneeId: Number(value) } : { assigneeRole: value }),
      })
      toast.success("Task created")
      setOpen(false); setTitle(""); setDetails(""); setDueAt(""); setUrgent(false)
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button size={size} variant={size === "sm" ? "outline" : "default"} onClick={() => setOpen(true)}><ListPlus className="w-4 h-4" /> New task</Button>
      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>New task{patientName ? ` for ${patientName}` : ""}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label htmlFor="task-title" className="block text-xs font-semibold mb-1">What needs doing?</label>
              <Input id="task-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Call patient about lab results" />
            </div>
            <div>
              <label htmlFor="task-details" className="block text-xs font-semibold mb-1">Details <span className="font-normal text-muted-foreground">(optional)</span></label>
              <textarea id="task-details" rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} className={field} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-assignee" className="block text-xs font-semibold mb-1">Assign to</label>
                <select id="task-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} className={field}>
                  <optgroup label="Anyone in a role">
                    {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={`role:${r}`}>{ROLE_LABEL[r]}</option>)}
                  </optgroup>
                  <optgroup label="A person">
                    {staff.map((s) => <option key={s.id} value={`staff:${s.id}`}>{s.name}</option>)}
                  </optgroup>
                </select>
              </div>
              <div>
                <label htmlFor="task-due" className="block text-xs font-semibold mb-1">Due</label>
                <Input id="task-due" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> Urgent</label>
            <Button type="submit" disabled={busy || !title.trim()} className="w-full">Create task</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
