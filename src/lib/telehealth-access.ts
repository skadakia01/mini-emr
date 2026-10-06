import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { can, getCurrentStaff } from "@/lib/staff-session"
import { isOccurrence } from "@/lib/schedule-utils"
import { canJoinNow, parseRoom } from "@/lib/telehealth"

/**
 * Who may be in this room right now: the appointment's patient, or staff with telehealth:join,
 * for a real TELEHEALTH occurrence that isn't cancelled, inside its join window.
 */
export async function telehealthAccess(room: string) {
  const parsed = parseRoom(room)
  if (!parsed) return { error: "Unknown visit", status: 404 } as const
  const appt = await prisma.appointment.findUnique({
    where: { id: parsed.appointmentId },
    include: { outcomes: true, patient: { select: { firstName: true, lastName: true } } },
  })
  if (!appt || appt.visitType !== "TELEHEALTH" || !isOccurrence(appt, parsed.occurrenceAt)) return { error: "Unknown visit", status: 404 } as const
  if (appt.outcomes.some((o) => +o.occurrenceAt === +parsed.occurrenceAt && o.status === "CANCELLED")) return { error: "This visit was cancelled", status: 410 } as const

  const staff = await getCurrentStaff()
  let role: "STAFF" | "PATIENT" | null = null
  if (staff && can(staff.role, "telehealth:join")) role = "STAFF"
  else if (!staff) {
    const patient = await getPatientFromSession()
    if (patient?.id === appt.patientId) role = "PATIENT"
  }
  if (!role) return { error: "Not allowed", status: 403 } as const
  if (!canJoinNow(parsed.occurrenceAt, appt.durationMinutes)) return { error: "This visit isn't open yet", status: 425 } as const
  return { role, appt, occurrenceAt: parsed.occurrenceAt, staffName: staff?.name } as const
}
