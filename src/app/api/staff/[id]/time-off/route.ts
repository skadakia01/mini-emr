import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId } from "@/lib/api"
import { getCurrentStaff } from "@/lib/staff-session"
import { timeOffSchema } from "@/lib/validation"
import { canEditAvailability } from "@/lib/availability-access"

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentStaff()
  if (!me) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const staffId = parseId((await params).id)
  if (!staffId || !canEditAvailability(me, staffId)) return Response.json({ error: "Forbidden" }, { status: 403 })
  const { data, error } = await parseBody(request, timeOffSchema)
  if (error) return error
  const row = await prisma.timeOff.create({ data: { ...data, staffId } })
  await audit(actorOf(me), "CREATE", "TimeOff", row.id)
  return Response.json({ data: row }, { status: 201 })
}
