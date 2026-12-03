import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { bookingSchema } from "@/lib/validation"
import { MAX_SELF_BOOKED_UPCOMING, busyIntervals, practiceTz, providerSlots } from "@/lib/booking"
import { notifyPatient } from "@/lib/notify"
import { sendPush } from "@/lib/push"

// Patient self-scheduling. The chosen slot is recomputed server-side (never trusted from the client)
// and the insert runs in a serializable transaction that re-checks the provider's calendar, so two
// patients can't book the same slot.
export async function POST(request: Request) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!(await rateLimit(`book:${patient.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, bookingSchema)
  if (error) return error

  const upcoming = await prisma.appointment.count({ where: { patientId: patient.id, bookedByPatient: true, dateTime: { gte: new Date() } } })
  if (upcoming >= MAX_SELF_BOOKED_UPCOMING) {
    return Response.json({ error: `You already have ${upcoming} upcoming visits booked online. Please call the office to book more.` }, { status: 409 })
  }

  const result = await providerSlots(data.providerId, data.visitType)
  const slot = result?.slots.find((s) => +s.start === +data.start)
  if (!result || !slot) return Response.json({ error: "That time is no longer available. Please pick another." }, { status: 409 })
  const { provider } = result
  const end = new Date(+slot.start + provider.slotMinutes * 60_000)

  let appointment
  try {
    appointment = await prisma.$transaction(async (tx) => {
      const clash = (await busyIntervals(provider, slot.start, end, tx)).some((b) => b.start < end && slot.start < b.end)
      if (clash) return null
      return tx.appointment.create({
        data: {
          patientId: patient.id, providerId: provider.id, providerName: provider.name, dateTime: slot.start, durationMinutes: provider.slotMinutes,
          visitType: data.visitType, locationId: slot.locationId, bookedByPatient: true, reason: data.reason,
        },
      })
    }, { isolationLevel: "Serializable" })
  } catch (e) {
    if ((e as { code?: string }).code === "P2034") appointment = null // serialization conflict: someone else got there first
    else throw e
  }
  if (!appointment) return Response.json({ error: "Someone just booked that time. Please pick another." }, { status: 409 })

  await audit(patient.actor, "BOOK", "Appointment", appointment.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  await sendPush({ staffIds: [provider.id] }, { title: "New online booking", body: "A patient booked a visit with you.", url: "/admin/schedule" })
  const when = new Intl.DateTimeFormat("en-US", { timeZone: practiceTz(), dateStyle: "full", timeStyle: "short" }).format(slot.start)
  const location = slot.locationId ? result.locations.get(slot.locationId) : null
  await notifyPatient(patient.id, {
    push: { title: "Visit booked", body: "Your visit is confirmed.", url: "/appointments" },
    email: {
      subject: "Your visit is booked",
      text: `Hi ${patient.firstName},\n\nYour ${data.visitType === "TELEHEALTH" ? "video visit" : "visit"} with ${provider.name} is booked for ${when}${location ? ` at ${location.name}` : ""}.\n\nYou can check in online up to 3 days before. Need to change it? Cancel from the portal at least 24 hours ahead and book a new time.`,
    },
  })
  return Response.json({ data: { id: appointment.id, start: appointment.dateTime } }, { status: 201 })
}
