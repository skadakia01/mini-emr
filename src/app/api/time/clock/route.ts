import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { clockSchema } from "@/lib/validation"

// Clock in / out for the signed-in staff member. One open entry at a time.
export async function POST(request: Request) {
  const { staff, denied } = await requireStaff("workforce:self")
  if (denied) return denied
  const { data, error } = await parseBody(request, clockSchema)
  if (error) return error
  const open = await prisma.timeEntry.findFirst({ where: { staffId: staff.id, clockOut: null } })
  const now = new Date()

  if (data.action === "in") {
    if (open) return Response.json({ error: "You're already clocked in" }, { status: 409 })
    const entry = await prisma.timeEntry.create({ data: { staffId: staff.id, clockIn: now, note: data.note } })
    await audit(actorOf(staff), "CLOCK_IN", "TimeEntry", entry.id)
    return Response.json({ data: entry }, { status: 201 })
  }
  if (!open) return Response.json({ error: "You're not clocked in" }, { status: 409 })
  const worked = Math.round((+now - +open.clockIn) / 60_000)
  const entry = await prisma.timeEntry.update({
    where: { id: open.id },
    data: { clockOut: now, breakMinutes: Math.min(data.breakMinutes, Math.max(0, worked)), note: data.note ?? open.note },
  })
  await audit(actorOf(staff), "CLOCK_OUT", "TimeEntry", entry.id)
  return Response.json({ data: entry })
}
