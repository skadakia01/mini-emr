import { localDate, zonedTime } from "@/lib/availability"

// Pure workforce math: weeks run Monday–Sunday in the practice time zone; days are "YYYY-MM-DD".

export const LEAVE_NOTICE_DAYS = 14
export const LEAVE_LABEL = { PTO: "Paid time off (PTO)", SICK: "Sick leave", UNPAID: "Unpaid leave", OTHER: "Other" } as const
export const WEEKLY_OVERTIME_MINUTES = 40 * 60
export const MAX_SHIFT_HOURS = 16

const pad = (n: number) => String(n).padStart(2, "0")
const ymd = (y: number, m0: number, d: number) => {
  const dt = new Date(Date.UTC(y, m0, d))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}
const parts = (day: string) => {
  const [y, m, d] = day.split("-").map(Number)
  return { y, m0: m - 1, d }
}

export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(`${s}T00:00:00Z`))

/** Calendar day of an instant in `tz`. */
export function dayOf(at: Date, tz: string) {
  const { y, m0, d } = localDate(at, tz)
  return ymd(y, m0, d)
}

export function addDays(day: string, n: number) {
  const { y, m0, d } = parts(day)
  return ymd(y, m0, d + n)
}

/** Monday of the week containing `day`. */
export function mondayOf(day: string) {
  const { y, m0, d } = parts(day)
  const weekday = new Date(Date.UTC(y, m0, d)).getUTCDay()
  return addDays(day, -((weekday + 6) % 7))
}

/** The instant a calendar day starts in `tz`. */
export const dayStart = (day: string, tz: string) => {
  const { y, m0, d } = parts(day)
  return zonedTime(y, m0, d, 0, tz)
}

export function weekRange(monday: string, tz: string) {
  return { from: dayStart(monday, tz), to: dayStart(addDays(monday, 7), tz), days: Array.from({ length: 7 }, (_, i) => addDays(monday, i)) }
}

/** Working days (Mon–Fri) between two days, inclusive. */
export function workingDays(start: string, end: string) {
  let n = 0
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const { y, m0, d } = parts(day)
    const w = new Date(Date.UTC(y, m0, d)).getUTCDay()
    if (w !== 0 && w !== 6) n++
  }
  return n
}

/** Planned leave needs LEAVE_NOTICE_DAYS of notice; sick leave can start today. */
export function leaveNoticeError(type: string, start: string, end: string, today: string) {
  if (end < start) return "The end date is before the start date."
  if (type === "SICK") return start < addDays(today, -7) ? "Sick leave can be recorded up to 7 days back." : null
  const earliest = addDays(today, LEAVE_NOTICE_DAYS)
  return start < earliest ? `Time off must be requested at least ${LEAVE_NOTICE_DAYS} days ahead (on or after ${earliest}). For sudden illness, choose Sick leave.` : null
}

export type EntryLike = { clockIn: Date; clockOut: Date | null; breakMinutes: number }

/** Minutes worked in one entry (an open entry counts up to `now`). */
export const entryMinutes = (e: EntryLike, now = new Date()) =>
  Math.max(0, Math.round((+(e.clockOut ?? now) - +e.clockIn) / 60_000) - e.breakMinutes)

/** Per-day minutes (by clock-in day) plus weekly totals with overtime past 40h.
 *  ponytail: an overnight entry counts toward the day it started; split it if you pay by day. */
export function summarizeWeek(entries: EntryLike[], days: string[], tz: string, now = new Date()) {
  const byDay = Object.fromEntries(days.map((d) => [d, 0])) as Record<string, number>
  for (const e of entries) {
    const day = dayOf(e.clockIn, tz)
    if (day in byDay) byDay[day] += entryMinutes(e, now)
  }
  const total = Object.values(byDay).reduce((a, b) => a + b, 0)
  return { byDay, total, regular: Math.min(total, WEEKLY_OVERTIME_MINUTES), overtime: Math.max(0, total - WEEKLY_OVERTIME_MINUTES) }
}

export const shiftMinutes = (s: { startsAt: Date; endsAt: Date }) => Math.round((+s.endsAt - +s.startsAt) / 60_000)

export const fmtHours = (minutes: number) => `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`
export const decimalHours = (minutes: number) => (minutes / 60).toFixed(2)

/** Display helpers (practice time zone). */
export const fmtTime = (d: Date, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(d)
/** Compact "8:00a" style for dense schedule grids. */
export const fmtShortTime = (d: Date, tz: string) =>
  fmtTime(d, tz).replace(/\s?(AM|PM)$/, (_, p: string) => p[0].toLowerCase())
export const fmtDayLabel = (day: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))
