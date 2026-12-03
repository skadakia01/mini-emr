import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { timeEntrySchema } from "@/lib/validation"
import { weekApproved } from "@/lib/workforce-server"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Entry not found" }, { status: 404 })
const locked = () => Response.json({ error: "That week's timesheet is approved. Unapprove it first." }, { status: 409 })

// Corrections are audited with the old values, so payroll changes are always traceable.
export async function PUT(request: Request, { params }: Ctx) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { data, error } = await parseBody(request, timeEntrySchema)
  if (error) return error
  const old = await prisma.timeEntry.findUnique({ where: { id } })
  if (!old || old.staffId !== data.staffId) return notFound()
  if ((await weekApproved(old.staffId, old.clockIn)) || (await weekApproved(old.staffId, data.clockIn))) return locked()
  await prisma.timeEntry.update({ where: { id }, data: { clockIn: data.clockIn, clockOut: data.clockOut, breakMinutes: data.breakMinutes, note: data.note, editedById: staff.id } })
  await audit(actorOf(staff), "UPDATE", "TimeEntry", id, { before: { clockIn: old.clockIn, clockOut: old.clockOut, breakMinutes: old.breakMinutes } })
  return Response.json({ data: { id } })
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const old = await prisma.timeEntry.findUnique({ where: { id } })
  if (!old) return notFound()
  if (await weekApproved(old.staffId, old.clockIn)) return locked()
  await prisma.timeEntry.delete({ where: { id } })
  await audit(actorOf(staff), "DELETE", "TimeEntry", id, { before: { staffId: old.staffId, clockIn: old.clockIn, clockOut: old.clockOut } })
  return Response.json({ data: { deleted: true } })
}
