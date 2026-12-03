"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format, isPast } from "date-fns"
import { toast } from "sonner"
import { CheckCircle2, Circle, RotateCcw } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

export type TaskRow = {
  id: number; title: string; details: string | null; status: "OPEN" | "IN_PROGRESS" | "BLOCKED" | "DONE"; urgent: boolean; position: number; dueAt: string | null; createdAt: string; completedAt: string | null
  assignee: string; patient: { id: number; name: string } | null; system: boolean
}

export default function TaskList({ tasks, compact = false, empty = "Nothing to do. Nice work." }: { tasks: TaskRow[]; compact?: boolean; empty?: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState<number | null>(null)

  async function setStatus(id: number, status: TaskRow["status"]) {
    setBusy(id)
    try {
      await apiFetch(`/api/tasks/${id}`, "PATCH", { status })
      toast.success(status === "DONE" ? "Task completed" : "Task reopened")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  if (tasks.length === 0) return <p className="px-5 py-8 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => {
        const open = t.status !== "DONE"
        const overdue = open && t.dueAt && isPast(new Date(t.dueAt))
        return (
          <li key={t.id} className="flex items-start gap-3 px-5 py-3">
            <button
              disabled={busy === t.id}
              onClick={() => setStatus(t.id, open ? "DONE" : "OPEN")}
              aria-label={open ? `Complete: ${t.title}` : `Reopen: ${t.title}`}
              className="mt-0.5 text-muted-foreground hover:text-primary disabled:opacity-50"
            >
              {open ? <Circle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${t.status === "DONE" ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {t.urgent && open && <span className="mr-2 rounded-full bg-red-50 dark:bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">Urgent</span>}
                {t.title}
              </p>
              {!compact && t.details && <p className="mt-0.5 text-sm text-muted-foreground whitespace-pre-wrap">{t.details}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {t.patient && <><Link href={`/admin/patients/${t.patient.id}`} className="font-medium text-primary underline underline-offset-2">{t.patient.name}</Link> · </>}
                {t.assignee}
                {t.dueAt && <span className={overdue ? "text-red-600 dark:text-red-400 font-medium" : ""}> · due {format(new Date(t.dueAt), "MMM d")}{overdue && " (overdue)"}</span>}
                {t.system && " · automatic"}
                {t.status === "DONE" && t.completedAt && ` · done ${format(new Date(t.completedAt), "MMM d")}`}
              </p>
            </div>
            {t.status === "DONE" && !compact && (
              <button onClick={() => setStatus(t.id, "OPEN")} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Reopen</button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
