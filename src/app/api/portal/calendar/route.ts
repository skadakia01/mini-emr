import { addMinutes, addMonths } from "date-fns"
import { getPatientFromSession } from "@/lib/auth-guard"
import { expandAppointments, expandRefills } from "@/lib/schedule-utils"

// RFC 5545 UTC timestamp: 20260101T093000Z
const ics = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
const ymd = (d: Date) => ics(d).slice(0, 8)
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n")

export async function GET() {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const now = new Date()
  const until = addMonths(now, 3)
  const stamp = ics(now)

  // Expanded occurrences (not RRULEs) so the file matches the portal exactly, end dates included.
  // ponytail: appointments have no duration field yet, so each event is 30 minutes.
  const events = [
    ...expandAppointments(patient.appointments, now, until).map(({ appointment: a, occurrenceDate: d }) => [
      "BEGIN:VEVENT",
      `UID:appt-${a.id}-${+d}@mini-emr`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${ics(d)}`,
      `DTEND:${ics(addMinutes(d, 30))}`,
      `SUMMARY:${esc(`Appointment with ${a.providerName}`)}`,
      "END:VEVENT",
    ]),
    ...expandRefills(patient.prescriptions, now, until).map(({ prescription: p, refillDate: d }) => [
      "BEGIN:VEVENT",
      `UID:refill-${p.id}-${+d}@mini-emr`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(d)}`,
      `SUMMARY:${esc(`Refill due: ${p.medicationName} ${p.dosage}`)}`,
      "END:VEVENT",
    ]),
  ].flat()

  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mini EMR//Patient Portal//EN", ...events, "END:VCALENDAR"].join("\r\n")

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mini-emr-schedule.ics"',
    },
  })
}
