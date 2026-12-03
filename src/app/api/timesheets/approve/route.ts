import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { timesheetApprovalSchema } from "@/lib/validation"
import { mondayOf } from "@/lib/workforce"
import { dbDate } from "@/lib/workforce-server"

async function handle(request: Request, approve: boolean) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, timesheetApprovalSchema)
  if (error) return error
  if (data.staffId === staff.id) return Response.json({ error: "Someone else has to approve your own timesheet" }, { status: 403 })
  const weekStart = dbDate(mondayOf(data.weekStart))
  if (approve) {
    const open = await prisma.timeEntry.count({ where: { staffId: data.staffId, clockOut: null } })
    if (open) return Response.json({ error: "This person is still clocked in. Clock them out (edit the entry) first." }, { status: 409 })
    await prisma.timesheetApproval.upsert({ where: { staffId_weekStart: { staffId: data.staffId, weekStart } }, create: { staffId: data.staffId, weekStart, approvedById: staff.id }, update: {} })
  } else {
    await prisma.timesheetApproval.deleteMany({ where: { staffId: data.staffId, weekStart } })
  }
  await audit(actorOf(staff), approve ? "APPROVE_TIMESHEET" : "UNAPPROVE_TIMESHEET", "Staff", data.staffId, { weekStart: mondayOf(data.weekStart) })
  return Response.json({ data: { approved: approve } })
}

export const POST = (request: Request) => handle(request, true)
export const DELETE = (request: Request) => handle(request, false)
