import { addHours } from "date-fns"
import { prisma } from "@/lib/prisma"
import { safeEqual } from "@/lib/staff-token"
import { notifyPatient } from "@/lib/notify"
import { expandAppointments } from "@/lib/schedule-utils"
import { appointmentsInWindow } from "@/lib/search"

export const dynamic = "force-dynamic"

// Called daily by Vercel Cron (vercel.json) with `Authorization: Bearer $CRON_SECRET`.
// Reminds patients about visits 12–36h out; the unique (appointment, occurrence) row makes reruns safe.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get("authorization") ?? ""
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const now = new Date()
  const from = addHours(now, 12)
  const to = addHours(now, 36)
  const appts = await prisma.appointment.findMany({
    where: appointmentsInWindow(from, to),
    include: { outcomes: true, reminders: true, location: true, patient: { select: { email: true, firstName: true } } },
  })

  // Each visit is shown in its location's time zone, falling back to the practice zone.
  const when = (d: Date, tz?: string | null) =>
    new Intl.DateTimeFormat("en-US", { timeZone: tz ?? process.env.PRACTICE_TIMEZONE ?? "UTC", dateStyle: "full", timeStyle: "short" }).format(d)
  let sent = 0
  for (const { appointment: a, occurrenceDate: d, status } of expandAppointments(appts, from, to)) {
    if (status !== "SCHEDULED" || a.reminders.some((r) => +r.occurrenceAt === +d)) continue
    // Claim first so two overlapping runs can't both send.
    const claimed = await prisma.appointmentReminder
      .create({ data: { appointmentId: a.id, occurrenceAt: d } })
      .then(() => true, () => false)
    if (!claimed) continue
    await notifyPatient(a.patientId, {
      push: { title: "Appointment tomorrow", body: "You have an upcoming visit. Tap for details.", url: "/appointments" },
      email: {
        subject: "Appointment reminder",
        text: `Hi ${a.patient.firstName},\n\nThis is a reminder of your ${a.visitType === "TELEHEALTH" ? "video visit" : "appointment"} on ${when(d, a.location?.timezone)}${a.visitType === "TELEHEALTH" ? ". Join from the Appointments page in the portal up to 15 minutes early" : a.location ? ` at ${a.location.name}, ${a.location.address}` : ""}.\n\nYou can check in online up to 3 days before your visit. Need to cancel? Sign in to the patient portal at least 24 hours ahead.`,
      },
      sms: `Reminder: you have a visit on ${when(d, a.location?.timezone)}. Check in or manage it online:`,
    })
    sent++
  }
  return Response.json({ sent })
}
