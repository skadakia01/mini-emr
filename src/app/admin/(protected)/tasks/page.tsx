import Link from "next/link"
import { subDays } from "date-fns"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import { parseId } from "@/lib/api"
import { OPEN_TASK, activeStaffOptions, myTasksWhere, taskInclude, toTaskRow } from "@/lib/tasks"
import TaskBoard from "@/components/tasks/TaskBoard"
import TaskList from "@/components/tasks/TaskList"
import NewTaskButton from "@/components/tasks/NewTaskButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Tasks" }

const VIEWS = { mine: "My board", team: "Team board", done: "Completed" } as const
type View = keyof typeof VIEWS

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ view?: string; patientId?: string }> }) {
  const staff = await requireStaffPage("task:write")
  const sp = await searchParams
  const view: View = sp.view && sp.view in VIEWS ? (sp.view as View) : "mine"
  const patientId = parseId(sp.patientId ?? "")

  // Boards show open work plus anything finished in the last 14 days.
  const recent: Prisma.TaskWhereInput = { OR: [OPEN_TASK, { status: "DONE", completedAt: { gte: subDays(new Date(), 14) } }] }
  const mine: Prisma.TaskWhereInput = { OR: [{ assigneeId: staff.id }, { assigneeId: null, assigneeRole: staff.role }] }
  const where: Prisma.TaskWhereInput = {
    AND: [view === "done" ? { status: "DONE" } : recent, view === "mine" ? mine : {}, patientId ? { patientId } : {}],
  }
  const [tasks, myOpen, allOpen, staffOptions, patient] = await Promise.all([
    prisma.task.findMany({ where, include: taskInclude, orderBy: view === "done" ? [{ completedAt: "desc" }] : [{ position: "asc" }, { createdAt: "asc" }], take: view === "done" ? 200 : 500 }),
    prisma.task.count({ where: myTasksWhere(staff) }),
    prisma.task.count({ where: OPEN_TASK }),
    activeStaffOptions(),
    patientId ? prisma.patient.findUnique({ where: { id: patientId }, select: { firstName: true, lastName: true } }) : null,
  ])
  const rows = tasks.map(toTaskRow)
  const tab = (v: View) => `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${view === v ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`
  const href = (v: View) => `/admin/tasks?view=${v}${patientId ? `&patientId=${patientId}` : ""}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Drag cards between columns to update them, or use each card&apos;s &ldquo;Move to&rdquo; menu. Abnormal lab results, urgent screening answers and failed payment plans add tasks automatically.
            {patient && <> Showing tasks for <strong>{patient.firstName} {patient.lastName}</strong>. <Link href={`/admin/tasks?view=${view}`} className="text-primary underline underline-offset-2">Show all</Link></>}
          </p>
        </div>
        <NewTaskButton staff={staffOptions} patientId={patientId ?? undefined} patientName={patient ? `${patient.firstName} ${patient.lastName}` : undefined} />
      </div>
      <nav className="inline-flex rounded-xl bg-muted p-1" aria-label="Task views">
        <Link href={href("mine")} className={tab("mine")} aria-current={view === "mine" ? "page" : undefined}>My board ({myOpen})</Link>
        <Link href={href("team")} className={tab("team")} aria-current={view === "team" ? "page" : undefined}>Team board ({allOpen})</Link>
        <Link href={href("done")} className={tab("done")} aria-current={view === "done" ? "page" : undefined}>Completed</Link>
      </nav>
      {view === "done" ? (
        <div className="bg-card border border-border rounded-xl shadow-sm"><TaskList tasks={rows} empty="No completed tasks yet." /></div>
      ) : (
        // Remount when the server data changes so the board's local state matches it.
        <TaskBoard key={rows.map((t) => `${t.id}:${t.status}:${t.position}`).join(",")} tasks={rows} />
      )}
    </div>
  )
}
