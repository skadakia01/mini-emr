import type { Prisma, StaffRole } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { sendPush, staffIdsWith } from "@/lib/push"
import { ROLE_LABEL } from "@/config/roles"

/** Open tasks this person should see: assigned to them, or to their role with no one picked yet. */
/** Every status except DONE counts as open work. */
export const OPEN_TASK: Prisma.TaskWhereInput = { status: { not: "DONE" } }

export const myTasksWhere = (staff: { id: number; role: StaffRole }): Prisma.TaskWhereInput => ({
  ...OPEN_TASK,
  OR: [{ assigneeId: staff.id }, { assigneeId: null, assigneeRole: staff.role }],
})

/**
 * Creates a task from a system event (createdById null). `source` de-duplicates: one open task per
 * source. Notifies the assignee (or everyone in the role) with a generic push.
 */
export async function createSystemTask(input: {
  title: string; details?: string; patientId?: number; assigneeId?: number | null; assigneeRole?: StaffRole; urgent?: boolean; source: string; dueAt?: Date
}) {
  if (await prisma.task.findFirst({ where: { source: input.source, ...OPEN_TASK } })) return null
  const task = await prisma.task.create({
    data: {
      title: input.title, details: input.details, patientId: input.patientId, urgent: !!input.urgent, source: input.source, dueAt: input.dueAt,
      assigneeId: input.assigneeId ?? null, assigneeRole: input.assigneeId ? null : input.assigneeRole,
    },
  })
  const staffIds = input.assigneeId ? [input.assigneeId] : input.assigneeRole ? await staffIdsWith([input.assigneeRole]) : []
  if (staffIds.length) await sendPush({ staffIds }, { title: input.urgent ? "Urgent task" : "New task", body: "A task was assigned to you.", url: "/admin/tasks", tag: `task-${task.id}` })
  return task
}


export const taskInclude = {
  patient: { select: { id: true, firstName: true, lastName: true } },
  assignee: { select: { name: true } },
} as const

/** Serializable row for TaskList. */
export function toTaskRow(t: Prisma.TaskGetPayload<{ include: typeof taskInclude }>) {
  return {
    id: t.id, title: t.title, details: t.details, status: t.status, urgent: t.urgent, position: t.position,
    dueAt: t.dueAt?.toISOString() ?? null, createdAt: t.createdAt.toISOString(), completedAt: t.completedAt?.toISOString() ?? null,
    assignee: t.assignee?.name ?? (t.assigneeRole ? `Any ${ROLE_LABEL[t.assigneeRole].toLowerCase()}` : "Unassigned"),
    patient: t.patient ? { id: t.patient.id, name: `${t.patient.firstName} ${t.patient.lastName}` } : null,
    system: t.createdById === null,
  }
}

export const activeStaffOptions = () =>
  prisma.staff.findMany({ where: { active: true }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } })
