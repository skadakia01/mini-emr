import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { copyWeekSchema } from "@/lib/validation"
import { practiceTz } from "@/lib/booking"
import { dayOf, dayStart, mondayOf, weekRange } from "@/lib/workforce"
import { onApprovedLeave, shiftOverlaps } from "@/lib/workforce-server"

// Copies one week's shifts to another week, keeping wall-clock times in the practice zone (so a
// 9:00 shift stays 9:00 across a DST change). Skips anything that would overlap or hit approved leave.
export async function POST(request: Request) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, copyWeekSchema)
  if (error) return error
  const tz = practiceTz()
  const from = weekRange(mondayOf(data.from), tz)
  const to = weekRange(mondayOf(data.to), tz)
  if (+from.from === +to.from) return Response.json({ error: "Pick a different week to copy into" }, { status: 400 })
  const source = await prisma.shift.findMany({ where: { startsAt: { gte: from.from, lt: from.to }, staff: { active: true } } })

  let created = 0
  let skipped = 0
  for (const s of source) {
    const offsetDays = from.days.indexOf(dayOf(s.startsAt, tz))
    if (offsetDays < 0) continue
    const dayStartFrom = dayStart(from.days[offsetDays], tz)
    const dayStartTo = dayStart(to.days[offsetDays], tz)
    const startsAt = new Date(+dayStartTo + (+s.startsAt - +dayStartFrom))
    const endsAt = new Date(+startsAt + (+s.endsAt - +s.startsAt))
    if ((await shiftOverlaps(s.staffId, startsAt, endsAt)) || (await onApprovedLeave(s.staffId, startsAt, endsAt))) {
      skipped++
      continue
    }
    await prisma.shift.create({ data: { staffId: s.staffId, startsAt, endsAt, locationId: s.locationId, note: s.note, createdById: staff.id } })
    created++
  }
  await audit(actorOf(staff), "COPY_WEEK", "Shift", null, { from: from.days[0], to: to.days[0], created, skipped })
  return Response.json({ data: { created, skipped } })
}
