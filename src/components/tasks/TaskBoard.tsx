"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format, isPast } from "date-fns"
import { toast } from "sonner"
import { GripVertical, Zap } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"
import type { TaskRow } from "./TaskList"

type Status = TaskRow["status"]
const COLUMNS: { id: Status; title: string; hint: string; accent: string }[] = [
  { id: "OPEN", title: "To do", hint: "Not started", accent: "bg-slate-400" },
  { id: "IN_PROGRESS", title: "In progress", hint: "Someone's on it", accent: "bg-blue-500" },
  { id: "BLOCKED", title: "Waiting", hint: "On the patient, a lab, a payer…", accent: "bg-amber-500" },
  { id: "DONE", title: "Done", hint: "Last 14 days", accent: "bg-emerald-500" },
]

const order = (a: TaskRow, b: TaskRow) =>
  a.position - b.position || Number(b.urgent) - Number(a.urgent) || (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9") || a.id - b.id

/**
 * Kanban board. Native HTML drag and drop (mouse); every card also has a "Move to" menu, which is
 * how keyboard and touch users move cards. Moves are optimistic and roll back if the server refuses.
 */
export default function TaskBoard({ tasks: initial }: { tasks: TaskRow[] }) {
  const router = useRouter()
  const [tasks, setTasks] = useState(initial)
  const [dragId, setDragId] = useState<number | null>(null)
  const [over, setOver] = useState<{ col: Status; before: number | null } | null>(null)
  const [announce, setAnnounce] = useState("")

  async function move(id: number, status: Status, beforeId: number | null) {
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    const column = tasks.filter((t) => t.status === status && t.id !== id).sort(order)
    let idx = beforeId === null ? column.length : column.findIndex((t) => t.id === beforeId)
    if (idx < 0) idx = column.length
    const prev = column[idx - 1]?.position
    const next = column[idx]?.position
    // Positions are fractional; when neighbours tie (e.g. all 0), renumber the whole column.
    const updates: { id: number; position: number; status?: Status }[] = []
    if (prev !== undefined && next !== undefined && prev >= next) {
      const reordered = [...column.slice(0, idx), task, ...column.slice(idx)]
      reordered.forEach((t, i) => updates.push({ id: t.id, position: (i + 1) * 1000, ...(t.id === id && { status }) }))
    } else {
      const position = prev === undefined && next === undefined ? 1000 : prev === undefined ? next! - 1000 : next === undefined ? prev + 1000 : (prev + next) / 2
      updates.push({ id, position, status })
    }
    const before = tasks
    setTasks(tasks.map((t) => {
      const u = updates.find((x) => x.id === t.id)
      return u ? { ...t, position: u.position, status: u.status ?? t.status, completedAt: u.status === "DONE" ? new Date().toISOString() : u.status ? null : t.completedAt } : t
    }))
    const label = COLUMNS.find((c) => c.id === status)!.title
    setAnnounce(`Moved "${task.title}" to ${label}`)
    try {
      await Promise.all(updates.map((u) => apiFetch(`/api/tasks/${u.id}`, "PATCH", { position: u.position, ...(u.status && u.status !== tasks.find((t) => t.id === u.id)?.status && { status: u.status }) })))
      if (status !== task.status) {
        toast.success(status === "DONE" ? "Task completed" : `Moved to ${label}`)
        router.refresh()
      }
    } catch (err) {
      setTasks(before)
      toast.error((err as Error).message)
    }
  }

  return (
    <div>
      <p className="sr-only" aria-live="polite">{announce}</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const cards = tasks.filter((t) => t.status === col.id).sort(order)
          const isOver = over?.col === col.id
          return (
            <section
              key={col.id}
              aria-labelledby={`col-${col.id}`}
              onDragOver={(e) => { e.preventDefault(); if (over?.col !== col.id || over.before !== null) setOver({ col: col.id, before: null }) }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
              onDrop={(e) => { e.preventDefault(); if (dragId !== null) move(dragId, col.id, over?.before ?? null); setDragId(null); setOver(null) }}
              className={`flex min-h-64 flex-col rounded-xl border bg-muted/40 transition-colors ${isOver ? "border-primary bg-primary/5" : "border-border"}`}
            >
              <header className="flex items-center gap-2 px-3 pt-3 pb-2">
                <span className={`h-2 w-2 rounded-full ${col.accent}`} aria-hidden />
                <h2 id={`col-${col.id}`} className="text-sm font-semibold text-foreground">{col.title}</h2>
                <span className="rounded-full bg-background px-2 text-xs font-medium text-muted-foreground">{cards.length}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">{col.hint}</span>
              </header>
              <ol className="flex-1 space-y-2 px-3 pb-3">
                {cards.map((t) => {
                  const overdue = t.status !== "DONE" && t.dueAt && isPast(new Date(t.dueAt))
                  return (
                    <li
                      key={t.id}
                      draggable
                      onDragStart={(e) => { setDragId(t.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(t.id)) }}
                      onDragEnd={() => { setDragId(null); setOver(null) }}
                      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); if (over?.before !== t.id) setOver({ col: col.id, before: t.id }) }}
                      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragId !== null && dragId !== t.id) move(dragId, col.id, t.id); setDragId(null); setOver(null) }}
                      className={`group rounded-lg border bg-card p-3 shadow-sm transition ${dragId === t.id ? "opacity-40" : ""} ${over?.before === t.id && dragId !== t.id ? "border-t-2 border-t-primary" : "border-border"} ${t.urgent && t.status !== "DONE" ? "border-l-4 border-l-red-500" : ""}`}
                    >
                      <div className="flex items-start gap-1.5">
                        <GripVertical className="mt-0.5 h-4 w-4 flex-shrink-0 cursor-grab text-muted-foreground/60 active:cursor-grabbing" aria-hidden />
                        <p className={`flex-1 text-sm font-medium ${t.status === "DONE" ? "text-muted-foreground line-through" : "text-foreground"}`}>{t.title}</p>
                        {t.urgent && t.status !== "DONE" && <span className="rounded-full bg-red-50 dark:bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">Urgent</span>}
                      </div>
                      {t.details && <p className="mt-1 line-clamp-2 pl-5 text-xs text-muted-foreground">{t.details}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 pl-5 text-[11px] text-muted-foreground">
                        {t.patient && <Link href={`/admin/patients/${t.patient.id}`} className="font-medium text-primary underline underline-offset-2">{t.patient.name}</Link>}
                        <span>{t.assignee}</span>
                        {t.dueAt && <span className={overdue ? "font-semibold text-red-600 dark:text-red-400" : ""}>Due {format(new Date(t.dueAt), "MMM d")}{overdue && " · overdue"}</span>}
                        {t.system && <span className="inline-flex items-center gap-0.5"><Zap className="h-3 w-3" aria-hidden />auto</span>}
                      </div>
                      <label className="mt-2 flex items-center gap-1.5 pl-5 text-[11px] text-muted-foreground">
                        <span className="sr-only">Move {t.title} to</span>
                        <span aria-hidden>Move to</span>
                        <select
                          value={t.status}
                          onChange={(e) => move(t.id, e.target.value as Status, null)}
                          className="rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] text-foreground"
                        >
                          {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                        </select>
                      </label>
                    </li>
                  )
                })}
                {cards.length === 0 && (
                  <li className={`rounded-lg border-2 border-dashed px-3 py-6 text-center text-xs text-muted-foreground ${isOver ? "border-primary" : "border-border"}`}>Drop tasks here</li>
                )}
              </ol>
            </section>
          )
        })}
      </div>
    </div>
  )
}
