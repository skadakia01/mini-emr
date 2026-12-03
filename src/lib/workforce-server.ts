import { prisma } from "@/lib/prisma"
import { practiceTz } from "@/lib/booking"
import { dayOf, mondayOf } from "@/lib/workforce"

export const today = () => dayOf(new Date(), practiceTz())
/** "YYYY-MM-DD" ↔ the Date Prisma uses for @db.Date columns (UTC midnight). */
export const dbDate = (day: string) => new Date(`${day}T00:00:00Z`)
export const fromDbDate = (d: Date) => d.toISOString().slice(0, 10)

/** Entries in a week a manager approved can't change until it's unapproved. */
export async function weekApproved(staffId: number, at: Date) {
  const weekStart = dbDate(mondayOf(dayOf(at, practiceTz())))
  return !!(await prisma.timesheetApproval.findUnique({ where: { staffId_weekStart: { staffId, weekStart } } }))
}

export async function shiftOverlaps(staffId: number, startsAt: Date, endsAt: Date, excludeId?: number) {
  return !!(await prisma.shift.findFirst({ where: { staffId, id: excludeId ? { not: excludeId } : undefined, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } } }))
}

/** Approved leave covering any part of [startsAt, endsAt) (by calendar day in the practice zone). */
export async function onApprovedLeave(staffId: number, startsAt: Date, endsAt: Date) {
  const tz = practiceTz()
  const first = dbDate(dayOf(startsAt, tz))
  const last = dbDate(dayOf(new Date(+endsAt - 1), tz))
  return !!(await prisma.leaveRequest.findFirst({ where: { staffId, status: "APPROVED", startDate: { lte: last }, endDate: { gte: first } } }))
}

/** PTO allowance for the calendar year of `year`, what's used (approved) and pending. */
export async function ptoBalance(staffId: number, year: number) {
  const [staff, rows] = await Promise.all([
    prisma.staff.findUnique({ where: { id: staffId }, select: { ptoDaysPerYear: true } }),
    prisma.leaveRequest.groupBy({
      by: ["status"],
      where: { staffId, type: "PTO", status: { in: ["APPROVED", "PENDING"] }, startDate: { gte: dbDate(`${year}-01-01`), lte: dbDate(`${year}-12-31`) } },
      _sum: { days: true },
    }),
  ])
  const sum = (s: string) => rows.find((r) => r.status === s)?._sum.days ?? 0
  const allowance = staff?.ptoDaysPerYear ?? 0
  return { allowance, used: sum("APPROVED"), pending: sum("PENDING"), remaining: allowance - sum("APPROVED") - sum("PENDING") }
}
