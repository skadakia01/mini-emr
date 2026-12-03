import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { taskUpdateSchema } from "@/lib/validation"

// Anyone on staff can complete, reopen or reassign a task: the work belongs to the practice.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("task:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, taskUpdateSchema)
  if (error) return error
  const { count } = await prisma.task.updateMany({
    where: { id: id ?? 0 },
    data: {
      ...data,
      ...(data.assigneeId && { assigneeRole: null }),
      ...(data.status === "DONE" && { completedAt: new Date(), completedById: staff.id }),
      ...(data.status && data.status !== "DONE" && { completedAt: null, completedById: null }),
    },
  })
  if (!count) return Response.json({ error: "Task not found" }, { status: 404 })
  if (data.status || data.assigneeId !== undefined || data.assigneeRole !== undefined || data.dueAt !== undefined || data.urgent !== undefined) {
    // Reordering alone (position) isn't worth an audit entry.
    await audit(actorOf(staff), data.status === "DONE" ? "COMPLETE" : "UPDATE", "Task", id, data.status ? { status: data.status } : undefined)
  }
  return Response.json({ data: { id } })
}
