import { addWeeks, addMonths, isBefore, isAfter } from "date-fns"

export type RepeatSchedule = "NONE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY"
export type RefillSchedule = "NONE" | "MONTHLY" | "QUARTERLY"
export type OccurrenceStatus = "SCHEDULED" | "COMPLETED" | "NO_SHOW" | "CANCELLED"

export type AppointmentLike = {
  id: number
  patientId: number
  providerName: string
  dateTime: string | Date
  repeatSchedule: RepeatSchedule
  endDate: string | Date | null
  durationMinutes?: number
  outcomes?: { occurrenceAt: string | Date; status: Exclude<OccurrenceStatus, "SCHEDULED"> }[]
  createdAt?: string | Date
  updatedAt?: string | Date
}

export type PrescriptionLike = {
  id: number
  patientId: number
  medicationName: string
  dosage: string
  quantity: number
  refillDate: string | Date
  refillSchedule: RefillSchedule
  createdAt?: string | Date
  updatedAt?: string | Date
}

export type AppointmentOccurrence<T extends AppointmentLike = AppointmentLike> = {
  appointment: T
  occurrenceDate: Date
  status: OccurrenceStatus
}

export type RefillOccurrence<T extends PrescriptionLike = PrescriptionLike> = {
  prescription: T
  refillDate: Date
}

function advanceAppt(date: Date, schedule: RepeatSchedule): Date {
  switch (schedule) {
    case "WEEKLY": return addWeeks(date, 1)
    case "BIWEEKLY": return addWeeks(date, 2)
    case "MONTHLY": return addMonths(date, 1)
    default: return date
  }
}

function advanceRefill(date: Date, schedule: RefillSchedule): Date {
  switch (schedule) {
    case "MONTHLY": return addMonths(date, 1)
    case "QUARTERLY": return addMonths(date, 3)
    default: return date
  }
}

export function expandAppointments<T extends AppointmentLike>(
  appointments: T[],
  fromDate: Date,
  toDate: Date,
): AppointmentOccurrence<T>[] {
  const results: AppointmentOccurrence<T>[] = []

  for (const appt of appointments) {
    const statusAt = new Map((appt.outcomes ?? []).map((o) => [new Date(o.occurrenceAt).getTime(), o.status]))
    const push = (d: Date) =>
      results.push({ appointment: appt, occurrenceDate: d, status: statusAt.get(d.getTime()) ?? "SCHEDULED" })

    const base = new Date(appt.dateTime)
    const endDate = appt.endDate ? new Date(appt.endDate) : null
    const effectiveEnd = endDate && isBefore(endDate, toDate) ? endDate : toDate

    if (appt.repeatSchedule === "NONE") {
      if (!isBefore(base, fromDate) && !isAfter(base, toDate)) push(base)
      continue
    }

    let current = new Date(base)
    while (isBefore(current, fromDate)) {
      current = advanceAppt(current, appt.repeatSchedule)
    }
    while (!isAfter(current, effectiveEnd)) {
      push(new Date(current))
      current = advanceAppt(current, appt.repeatSchedule)
    }
  }

  return results.sort((a, b) => a.occurrenceDate.getTime() - b.occurrenceDate.getTime())
}

/** True when `at` is exactly one of the appointment's occurrences. */
export function isOccurrence(appt: AppointmentLike, at: Date) {
  return expandAppointments([appt], at, at).length === 1
}

export function expandRefills<T extends PrescriptionLike>(
  prescriptions: T[],
  fromDate: Date,
  toDate: Date,
): RefillOccurrence<T>[] {
  const results: RefillOccurrence<T>[] = []

  for (const rx of prescriptions) {
    const base = new Date(rx.refillDate)

    if (rx.refillSchedule === "NONE") {
      if (!isBefore(base, fromDate) && !isAfter(base, toDate)) {
        results.push({ prescription: rx, refillDate: base })
      }
      continue
    }

    let current = new Date(base)
    while (isBefore(current, fromDate)) {
      current = advanceRefill(current, rx.refillSchedule)
    }
    while (!isAfter(current, toDate)) {
      results.push({ prescription: rx, refillDate: new Date(current) })
      current = advanceRefill(current, rx.refillSchedule)
    }
  }

  return results.sort((a, b) => a.refillDate.getTime() - b.refillDate.getTime())
}
