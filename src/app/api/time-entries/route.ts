import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { timeEntrySchema } from "@/lib/validation"
import { weekApproved } from "@/lib/workforce-server"

// Managers add a missed entry (e.g. someone forgot to clock in).
export async function POST(request: Request) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, timeEntrySchema)
  if (error) return error
  if (await weekApproved(data.staffId, data.clockIn)) return Response.json({ error: "That week's timesheet is approved. Unapprove it first." }, { status: 409 })
  const entry = await prisma.timeEntry.create({ data: { ...data, editedById: staff.id } })
  await audit(actorOf(staff), "CREATE", "TimeEntry", entry.id, { staffId: data.staffId })
  return Response.json({ data: entry }, { status: 201 })
}
