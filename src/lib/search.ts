import type { Prisma } from "@prisma/client"

export const PAGE_SIZE = 20

/** "mark john" → every word must match name, email or phone (case-insensitive). */
export function patientSearchWhere(q: string | undefined): Prisma.PatientWhereInput {
  const terms = (q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 5)
  return {
    AND: terms.map((t) => ({
      OR: [
        { firstName: { contains: t, mode: "insensitive" } },
        { lastName: { contains: t, mode: "insensitive" } },
        { email: { contains: t, mode: "insensitive" } },
        { phone: { contains: t } },
      ],
    })),
  }
}

/** Appointments that can have an occurrence in [from, to]; keeps recurrence expansion off the full table. */
export function appointmentsInWindow(from: Date, to: Date): Prisma.AppointmentWhereInput {
  return {
    dateTime: { lte: to },
    OR: [
      { repeatSchedule: "NONE", dateTime: { gte: from } },
      { repeatSchedule: { not: "NONE" }, OR: [{ endDate: null }, { endDate: { gte: from } }] },
    ],
  }
}

export function refillsInWindow(from: Date, to: Date): Prisma.PrescriptionWhereInput {
  return { refillDate: { lte: to }, OR: [{ refillSchedule: { not: "NONE" } }, { refillDate: { gte: from } }] }
}
