// Pure slot math for online booking. Working hours are wall-clock minutes in a location's time zone,
// so 9:00–17:00 stays 9:00–17:00 across daylight-saving changes.

export type VisitKind = "IN_PERSON" | "TELEHEALTH"
export type Block = { weekday: number; startMinute: number; endMinute: number; locationId: number | null; visitType: VisitKind | null }
export type Interval = { start: Date; end: Date }
export type Slot = { start: Date; locationId: number | null }

/** Minutes the zone is ahead of UTC at that instant (New York in winter → -300). */
export function tzOffsetMinutes(at: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  return (Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - Math.floor(at.getTime() / 1000) * 1000) / 60_000
}

/** The instant when the wall clock in `tz` reads y-m-d + minutes. */
export function zonedTime(y: number, m0: number, d: number, minutes: number, tz: string) {
  const guess = Date.UTC(y, m0, d, 0, minutes)
  const first = tzOffsetMinutes(new Date(guess), tz)
  const t = guess - first * 60_000
  const second = tzOffsetMinutes(new Date(t), tz)
  return new Date(second === first ? t : guess - second * 60_000)
}

/** Calendar date (and weekday, 0 = Sunday) of an instant in `tz`. */
export function localDate(at: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const y = get("year"), m0 = get("month") - 1, d = get("day")
  return { y, m0, d, weekday: new Date(Date.UTC(y, m0, d)).getUTCDay() }
}

const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end

/**
 * Bookable starts over `days` calendar days from `from` (in `practiceTz`), for one visit type.
 * Skips anything inside time off, overlapping a busy interval, or sooner than `minNoticeMinutes`.
 */
export function openSlots(opts: {
  blocks: Block[]; timeOff: Interval[]; busy: Interval[]; from: Date; days: number; slotMinutes: number
  visitType: VisitKind; practiceTz: string; tzFor: (locationId: number | null) => string; now: Date; minNoticeMinutes?: number
}): Slot[] {
  const { blocks, timeOff, busy, from, days, slotMinutes, visitType, practiceTz, tzFor, now, minNoticeMinutes = 120 } = opts
  const earliest = new Date(+now + minNoticeMinutes * 60_000)
  const start = localDate(from, practiceTz)
  const seen = new Map<number, Slot>()
  for (let i = 0; i < days; i++) {
    const day = new Date(Date.UTC(start.y, start.m0, start.d + i))
    const [y, m0, d, weekday] = [day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), day.getUTCDay()]
    for (const b of blocks) {
      if (b.weekday !== weekday || (b.visitType && b.visitType !== visitType)) continue
      const tz = tzFor(b.locationId)
      for (let m = b.startMinute; m + slotMinutes <= b.endMinute; m += slotMinutes) {
        const s = zonedTime(y, m0, d, m, tz)
        const slot = { start: s, end: new Date(+s + slotMinutes * 60_000) }
        if (s < earliest || seen.has(+s)) continue
        if (timeOff.some((t) => overlaps(slot, t)) || busy.some((t) => overlaps(slot, t))) continue
        seen.set(+s, { start: s, locationId: visitType === "TELEHEALTH" ? null : b.locationId })
      }
    }
  }
  return [...seen.values()].sort((a, b) => +a.start - +b.start)
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const
export const minutesToTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
export const timeToMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}
