import { addDays } from "date-fns"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { expandAppointments } from "@/lib/schedule-utils"
import { appointmentsInWindow } from "@/lib/search"
import { openSlots, type VisitKind } from "@/lib/availability"

// Server side of online booking: loads a provider's hours, time off and existing visits, then asks
// the pure slot calculator. Used both to show slots and to re-validate a chosen slot on submit.

export const BOOKING_DAYS = 28
export const MAX_SELF_BOOKED_UPCOMING = 3
export const practiceTz = () => process.env.PRACTICE_TIMEZONE ?? "America/New_York"

export const bookableProviders = () =>
  prisma.staff.findMany({
    where: { active: true, selfBookable: true, schedules: { some: {} } },
    select: { id: true, name: true, slotMinutes: true, role: true, schedules: { select: { visitType: true } } },
    orderBy: { name: "asc" },
  })

/** Visits can last up to 8h, so look back that far for ones that started earlier and run into the window. */
const MAX_VISIT_MS = 8 * 60 * 60_000

/** Provider's busy time: every non-cancelled visit occurrence (linked by id, or by name for older rows). */
export async function busyIntervals(provider: { id: number; name: string }, windowStart: Date, to: Date, db: Pick<Prisma.TransactionClient, "appointment"> = prisma) {
  const from = new Date(+windowStart - MAX_VISIT_MS)
  const appts = await db.appointment.findMany({
    where: { ...appointmentsInWindow(from, to), OR: [{ providerId: provider.id }, { providerId: null, providerName: provider.name }] },
    include: { outcomes: true },
  })
  return expandAppointments(appts, from, to)
    .filter((o) => o.status !== "CANCELLED")
    .map((o) => ({ start: o.occurrenceDate, end: new Date(+o.occurrenceDate + o.appointment.durationMinutes * 60_000) }))
}

export async function providerSlots(providerId: number, visitType: VisitKind, now = new Date(), days = BOOKING_DAYS) {
  const provider = await prisma.staff.findFirst({
    where: { id: providerId, active: true, selfBookable: true },
    include: { schedules: true, timeOff: { where: { endsAt: { gte: now } } } },
  })
  if (!provider) return null
  const to = addDays(now, days + 1)
  const locations = new Map((await prisma.location.findMany({ select: { id: true, timezone: true, name: true, active: true } })).map((l) => [l.id, l]))
  const blocks = provider.schedules.filter((b) => !b.locationId || locations.get(b.locationId)?.active)
  const slots = openSlots({
    blocks, timeOff: provider.timeOff.map((t) => ({ start: t.startsAt, end: t.endsAt })), busy: await busyIntervals(provider, now, to),
    from: now, days, slotMinutes: provider.slotMinutes, visitType, practiceTz: practiceTz(), now,
    tzFor: (id) => (id && locations.get(id)?.timezone) || practiceTz(),
  })
  return { provider, slots, locations }
}

/** Links a free-text provider name to a staff member when it matches one, so their calendar blocks online slots. */
export async function providerIdFor(providerName: string | undefined) {
  if (!providerName) return undefined
  const staff = await prisma.staff.findFirst({ where: { name: { equals: providerName.trim(), mode: "insensitive" }, active: true }, select: { id: true } })
  return staff?.id ?? null
}
