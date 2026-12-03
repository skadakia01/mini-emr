import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { taskCreateSchema } from "@/lib/validation"
import { sendPush } from "@/lib/push"

export async function POST(request: Request) {
  const { staff, denied } = await requireStaff("task:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, taskCreateSchema)
  if (error) return error
  if (data.assigneeId && !(await prisma.staff.count({ where: { id: data.assigneeId, active: true } }))) {
    return Response.json({ error: "That staff member isn't active" }, { status: 400 })
  }
  try {
    const task = await prisma.task.create({
      data: { ...data, assigneeRole: data.assigneeId ? null : data.assigneeRole, createdById: staff.id },
    })
    await audit(actorOf(staff), "CREATE", "Task", task.id)
    if (task.assigneeId && task.assigneeId !== staff.id) {
      await sendPush({ staffIds: [task.assigneeId] }, { title: task.urgent ? "Urgent task" : "New task", body: "A task was assigned to you.", url: "/admin/tasks", tag: `task-${task.id}` })
    }
    return Response.json({ data: task }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") return Response.json({ error: "Patient not found" }, { status: 404 })
    throw e
  }
}
