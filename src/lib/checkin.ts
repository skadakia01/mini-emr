import { prisma } from "@/lib/prisma"
import { expandAppointments } from "@/lib/schedule-utils"
import { formStatuses, formsDue } from "@/lib/forms"

export const CHECKIN_OPENS_HOURS = 72

export const checkInOpen = (occurrenceAt: Date, now = new Date()) =>
  now >= new Date(+occurrenceAt - CHECKIN_OPENS_HOURS * 3600_000) && now < occurrenceAt

/** Loads one visit occurrence of this patient, with everything check-in needs, or null if it isn't valid. */
export async function checkInContext(patientId: number, appointmentId: number, occurrenceAt: Date) {
  const appt = await prisma.appointment.findFirst({
    where: { id: appointmentId, patientId },
    include: { outcomes: true, checkIns: { where: { occurrenceAt } }, location: true },
  })
  if (!appt) return null
  const occ = expandAppointments([appt], occurrenceAt, occurrenceAt)[0]
  if (!occ || occ.status !== "SCHEDULED") return null
  const [statuses, policies] = await Promise.all([
    formStatuses(patientId, appt.visitType === "TELEHEALTH"),
    prisma.insurancePolicy.findMany({ where: { patientId, active: true }, orderBy: { isPrimary: "desc" } }),
  ])
  return { appt, occurrenceAt, done: appt.checkIns[0] ?? null, due: formsDue(statuses), policies }
}
