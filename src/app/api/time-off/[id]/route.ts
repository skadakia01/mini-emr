import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId } from "@/lib/api"
import { getCurrentStaff } from "@/lib/staff-session"
import { canEditAvailability } from "@/lib/availability-access"

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentStaff()
  if (!me) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const id = parseId((await params).id)
  const row = id ? await prisma.timeOff.findUnique({ where: { id } }) : null
  if (!row) return Response.json({ error: "Not found" }, { status: 404 })
  if (!canEditAvailability(me, row.staffId)) return Response.json({ error: "Forbidden" }, { status: 403 })
  await prisma.timeOff.delete({ where: { id: row.id } })
  await audit(actorOf(me), "DELETE", "TimeOff", row.id)
  return Response.json({ data: { deleted: true } })
}
