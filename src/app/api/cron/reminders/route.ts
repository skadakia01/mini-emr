import { addHours } from "date-fns"
import { prisma } from "@/lib/prisma"
import { safeEqual } from "@/lib/staff-token"
import { sendEmail } from "@/lib/email"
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
    include: { outcomes: true, reminders: true, patient: { select: { email: true, firstName: true } } },
  })

  const when = new Intl.DateTimeFormat("en-US", {
    timeZone: process.env.PRACTICE_TIMEZONE ?? "UTC",
    dateStyle: "full",
    timeStyle: "short",
  })
  let sent = 0
  for (const { appointment: a, occurrenceDate: d, status } of expandAppointments(appts, from, to)) {
    if (status !== "SCHEDULED" || a.reminders.some((r) => +r.occurrenceAt === +d)) continue
    // Claim first so two overlapping runs can't both send.
    const claimed = await prisma.appointmentReminder
      .create({ data: { appointmentId: a.id, occurrenceAt: d } })
      .then(() => true, () => false)
    if (!claimed) continue
    await sendEmail(
      a.patient.email,
      "Appointment reminder",
      `Hi ${a.patient.firstName},\n\nThis is a reminder of your appointment on ${when.format(d)}.\n\nNeed to cancel? Sign in to the patient portal at least 24 hours ahead.`,
    )
    sent++
  }
  return Response.json({ sent })
}
