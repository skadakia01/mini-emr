import { addHours, addMinutes, addMonths, format, isToday, isTomorrow } from "date-fns"
import Link from "next/link"
import { requirePatient } from "@/lib/auth-guard"
import { expandAppointments } from "@/lib/schedule-utils"
import { Calendar, CalendarPlus, Clock, ChevronLeft, RefreshCw } from "lucide-react"
import StatusBadge from "@/components/shared/StatusBadge"
import CancelVisitButton from "@/components/portal/CancelVisitButton"
import JoinVideoButton from "@/components/telehealth/JoinVideoButton"
import { prisma } from "@/lib/prisma"
import { getT } from "@/lib/i18n-server"
import { checkInOpen } from "@/lib/checkin"

export const dynamic = "force-dynamic"
export const metadata = { title: "Appointments" }

const REPEAT_LABEL: Record<string, { label: string; color: string }> = {
  NONE:     { label: "One-time",  color: "bg-muted text-foreground/70" },
  WEEKLY:   { label: "Weekly",    color: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  BIWEEKLY: { label: "Biweekly", color: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  MONTHLY:  { label: "Monthly",   color: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300" },
}

function dateLabel(date: Date) {
  if (isToday(date)) return "Today"
  if (isTomorrow(date)) return "Tomorrow"
  return format(date, "EEEE, MMMM d")
}

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ booked?: string; checkedin?: string }> }) {
  const patient = await requirePatient()
  const { t } = await getT()
  const sp = await searchParams

  const now = new Date()
  const locationsById = new Map((await prisma.location.findMany()).map((l) => [l.id, l]))
  const threeMonths = addMonths(now, 3)
  const expanded = expandAppointments(patient.appointments, now, threeMonths)

  const grouped = expanded.reduce<Record<string, typeof expanded>>((acc, occ) => {
    const key = format(occ.occurrenceDate, "MMMM yyyy")
    if (!acc[key]) acc[key] = []
    acc[key].push(occ)
    return acc
  }, {})

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground/80 mb-5 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("appt.title")}</h1>
            <p className="text-sm text-muted-foreground">Next 3 months · {expanded.length} occurrence{expanded.length !== 1 ? "s" : ""}</p>
          </div>
          <Link href="/appointments/book" className="ml-auto inline-flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90">
            <CalendarPlus className="w-4 h-4" aria-hidden /> {t("appt.book")}
          </Link>
          <a
            href="/api/portal/calendar"
            download
            className="inline-flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Add to calendar</span>
          </a>
        </div>
      </div>

      {(sp.booked || sp.checkedin) && (
        <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300">
          {sp.booked ? t("appt.booked") : t("ci.done")}
        </div>
      )}

      {expanded.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center shadow-sm">
          <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-6 h-6 text-muted-foreground/60" />
          </div>
          <p className="text-foreground/70 font-medium">No upcoming appointments</p>
          <p className="text-muted-foreground text-sm mt-1">Nothing scheduled in the next 3 months.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([month, occs]) => (
            <div key={month}>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{month}</span>
                <div className="flex-1 h-px bg-muted" />
                <span className="text-xs text-muted-foreground/60">{occs.length}</span>
              </div>

              <div className="space-y-3">
                {occs.map(({ appointment, occurrenceDate, status }) => {
                  const repeat = REPEAT_LABEL[appointment.repeatSchedule]
                  const isRecurring = appointment.repeatSchedule !== "NONE"
                  const cancelled = status === "CANCELLED"
                  // Online cancellation needs 24h notice (enforced server-side too).
                  const cancellable = status === "SCHEDULED" && occurrenceDate > addHours(now, 24)
                  return (
                    <div
                      key={`${appointment.id}-${occurrenceDate.getTime()}`}
                      className={`bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow ${cancelled ? "opacity-60" : ""}`}
                    >
                      <div className="flex items-stretch">
                        {/* Date column */}
                        <div className={`w-16 ${cancelled ? "bg-muted-foreground" : "bg-blue-600"} flex flex-col items-center justify-center py-4 flex-shrink-0`}>
                          <span className="text-blue-200 text-xs font-medium uppercase">
                            {format(occurrenceDate, "MMM")}
                          </span>
                          <span className="text-white text-2xl font-bold leading-none mt-0.5">
                            {format(occurrenceDate, "d")}
                          </span>
                          <span className="text-blue-200 text-xs mt-0.5">
                            {format(occurrenceDate, "EEE")}
                          </span>
                        </div>

                        {/* Content */}
                        <div className="flex-1 px-5 py-4 flex items-center justify-between gap-4">
                          <div>
                            <p className={`font-semibold text-foreground ${cancelled ? "line-through" : ""}`}>{appointment.providerName}</p>
                            <div className="flex items-center gap-1.5 mt-1.5">
                              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                              <span className="text-sm text-muted-foreground">{dateLabel(occurrenceDate)} · {format(occurrenceDate, "h:mm")}–{format(addMinutes(occurrenceDate, appointment.durationMinutes), "h:mm a")}</span>
                            </div>
                            {appointment.visitType === "IN_PERSON" && appointment.locationId && locationsById.get(appointment.locationId) && (
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationsById.get(appointment.locationId)!.address)}`}
                                target="_blank"
                                rel="noopener"
                                className="mt-1 block text-xs text-muted-foreground hover:text-foreground hover:underline"
                              >
                                📍 {locationsById.get(appointment.locationId)!.name} · {locationsById.get(appointment.locationId)!.address}
                              </a>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-2 flex-shrink-0">
                            {status === "SCHEDULED" ? (
                              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${repeat.color}`}>
                                {repeat.label}
                              </span>
                            ) : <StatusBadge status={status} />}
                            {appointment.visitType === "TELEHEALTH" && status === "SCHEDULED" && (
                              <JoinVideoButton appointmentId={appointment.id} occurrenceAt={occurrenceDate} durationMinutes={appointment.durationMinutes} base="/visit" now={now} />
                            )}
                            {status === "SCHEDULED" && (appointment.checkIns.some((c) => +c.occurrenceAt === +occurrenceDate)
                              ? <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">{t("appt.checkedIn")}</span>
                              : checkInOpen(occurrenceDate, now) && (
                                <Link href={`/appointments/check-in?appointmentId=${appointment.id}&at=${encodeURIComponent(occurrenceDate.toISOString())}`} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90">{t("appt.checkIn")}</Link>
                              ))}
                            {cancellable && (
                              <CancelVisitButton
                                appointmentId={appointment.id}
                                occurrenceAt={occurrenceDate.toISOString()}
                                label={format(occurrenceDate, "EEE, MMM d 'at' h:mm a")}
                              />
                            )}
                            {isRecurring && (
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <RefreshCw className="w-3 h-3" />
                                <span>Recurring</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
