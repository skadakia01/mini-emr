import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId } from "@/lib/api"
import { getCurrentStaff } from "@/lib/staff-session"
import { availabilitySchema } from "@/lib/validation"
import { canEditAvailability } from "@/lib/availability-access"

// Replaces a provider's weekly hours in one go (the editor always sends the full set).
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentStaff()
  if (!me) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const staffId = parseId((await params).id)
  if (!staffId || !canEditAvailability(me, staffId)) return Response.json({ error: "Forbidden" }, { status: 403 })
  const { data, error } = await parseBody(request, availabilitySchema)
  if (error) return error

  const overlap = data.blocks.some((a, i) => data.blocks.some((b, j) => i < j && a.weekday === b.weekday && a.startMinute < b.endMinute && b.startMinute < a.endMinute))
  if (overlap) return Response.json({ error: "Two blocks on the same day overlap" }, { status: 400 })

  await prisma.$transaction([
    prisma.staff.update({ where: { id: staffId }, data: { selfBookable: data.selfBookable, slotMinutes: data.slotMinutes } }),
    prisma.providerSchedule.deleteMany({ where: { staffId } }),
    prisma.providerSchedule.createMany({ data: data.blocks.map((b) => ({ ...b, staffId })) }),
  ])
  await audit(actorOf(me), "UPDATE_AVAILABILITY", "Staff", staffId, { blocks: data.blocks.length, selfBookable: data.selfBookable })
  return Response.json({ data: { saved: true } })
}
