import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { shiftSchema } from "@/lib/validation"
import { onApprovedLeave, shiftOverlaps } from "@/lib/workforce-server"
import { sendPush } from "@/lib/push"

export async function POST(request: Request) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, shiftSchema)
  if (error) return error
  if (!(await prisma.staff.count({ where: { id: data.staffId, active: true } }))) return Response.json({ error: "That staff member isn't active" }, { status: 400 })
  if (await shiftOverlaps(data.staffId, data.startsAt, data.endsAt)) return Response.json({ error: "This overlaps another shift for the same person" }, { status: 409 })
  if (await onApprovedLeave(data.staffId, data.startsAt, data.endsAt)) return Response.json({ error: "This person has approved time off then" }, { status: 409 })
  const shift = await prisma.shift.create({ data: { ...data, createdById: staff.id } })
  await audit(actorOf(staff), "CREATE", "Shift", shift.id, { staffId: data.staffId })
  if (data.staffId !== staff.id) await sendPush({ staffIds: [data.staffId] }, { title: "Schedule updated", body: "A shift was added to your schedule.", url: "/admin/my-schedule" })
  return Response.json({ data: shift }, { status: 201 })
}
