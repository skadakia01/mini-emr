import Link from "next/link"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import { parseId } from "@/lib/api"
import { activeStaffOptions, myTasksWhere, taskInclude, toTaskRow } from "@/lib/tasks"
import TaskList from "@/components/tasks/TaskList"
import NewTaskButton from "@/components/tasks/NewTaskButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Tasks" }

const VIEWS = { mine: "My tasks", open: "All open", done: "Completed" } as const
type View = keyof typeof VIEWS

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ view?: string; patientId?: string }> }) {
  const staff = await requireStaffPage("task:write")
  const sp = await searchParams
  const view: View = sp.view && sp.view in VIEWS ? (sp.view as View) : "mine"
  const patientId = parseId(sp.patientId ?? "")

  const base: Prisma.TaskWhereInput = view === "mine" ? myTasksWhere(staff) : { status: view === "done" ? "DONE" : "OPEN" }
  const where: Prisma.TaskWhereInput = { ...base, ...(patientId && { patientId }) }
  const [tasks, counts, staffOptions, patient] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude,
      // Urgent first, then soonest due (no due date last), then oldest.
      orderBy: view === "done" ? [{ completedAt: "desc" }] : [{ urgent: "desc" }, { dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 200,
    }),
    Promise.all([prisma.task.count({ where: myTasksWhere(staff) }), prisma.task.count({ where: { status: "OPEN" } })]),
    activeStaffOptions(),
    patientId ? prisma.patient.findUnique({ where: { id: patientId }, select: { firstName: true, lastName: true } }) : null,
  ])
  const tab = (v: View) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${view === v ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`
  const href = (v: View) => `/admin/tasks?view=${v}${patientId ? `&patientId=${patientId}` : ""}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Follow-ups for the team. Abnormal lab results, urgent screening answers and failed payment plans create tasks automatically.
            {patient && <> Showing tasks for <strong>{patient.firstName} {patient.lastName}</strong>. <Link href={`/admin/tasks?view=${view}`} className="text-primary hover:underline">Show all</Link></>}
          </p>
        </div>
        <NewTaskButton staff={staffOptions} patientId={patientId ?? undefined} patientName={patient ? `${patient.firstName} ${patient.lastName}` : undefined} />
      </div>
      <nav className="inline-flex rounded-xl bg-muted p-1" aria-label="Task views">
        <Link href={href("mine")} className={tab("mine")} aria-current={view === "mine" ? "page" : undefined}>My tasks ({counts[0]})</Link>
        <Link href={href("open")} className={tab("open")} aria-current={view === "open" ? "page" : undefined}>All open ({counts[1]})</Link>
        <Link href={href("done")} className={tab("done")} aria-current={view === "done" ? "page" : undefined}>Completed</Link>
      </nav>
      <div className="bg-card border border-border rounded-xl shadow-sm">
        <TaskList tasks={tasks.map(toTaskRow)} empty={view === "done" ? "No completed tasks yet." : "Nothing to do. Nice work."} />
      </div>
    </div>
  )
}
