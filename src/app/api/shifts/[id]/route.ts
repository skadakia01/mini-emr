import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { shiftSchema } from "@/lib/validation"
import { onApprovedLeave, shiftOverlaps } from "@/lib/workforce-server"

type Ctx = { params: Promise<{ id: string }> }

export async function PUT(request: Request, { params }: Ctx) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { data, error } = await parseBody(request, shiftSchema)
  if (error) return error
  if (await shiftOverlaps(data.staffId, data.startsAt, data.endsAt, id)) return Response.json({ error: "This overlaps another shift for the same person" }, { status: 409 })
  if (await onApprovedLeave(data.staffId, data.startsAt, data.endsAt)) return Response.json({ error: "This person has approved time off then" }, { status: 409 })
  const { count } = await prisma.shift.updateMany({ where: { id }, data })
  if (!count) return Response.json({ error: "Shift not found" }, { status: 404 })
  await audit(actorOf(staff), "UPDATE", "Shift", id)
  return Response.json({ data: { id } })
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { count } = await prisma.shift.deleteMany({ where: { id } })
  if (!count) return Response.json({ error: "Shift not found" }, { status: 404 })
  await audit(actorOf(staff), "DELETE", "Shift", id)
  return Response.json({ data: { deleted: true } })
}
