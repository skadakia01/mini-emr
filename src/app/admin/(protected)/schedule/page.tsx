import Link from "next/link"
import { addDays, addMinutes, endOfDay, format, isToday, parseISO, startOfDay, startOfWeek } from "date-fns"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { expandAppointments } from "@/lib/schedule-utils"
import { appointmentsInWindow } from "@/lib/search"
import OccurrenceStatusSelect from "@/components/admin/OccurrenceStatusSelect"
import StatusBadge from "@/components/shared/StatusBadge"
import JoinVideoButton from "@/components/telehealth/JoinVideoButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Schedule" }

type SP = Promise<{ date?: string; view?: string; provider?: string; location?: string }>

export default async function SchedulePage({ searchParams }: { searchParams: SP }) {
  const staff = await requireStaffPage("patient:read")
  const sp = await searchParams
  const view = sp.view === "week" ? "week" : "day"
  const parsed = sp.date ? parseISO(sp.date) : new Date()
  const anchor = Number.isNaN(+parsed) ? new Date() : parsed
  const from = view === "week" ? startOfWeek(anchor, { weekStartsOn: 1 }) : startOfDay(anchor)
  const to = endOfDay(view === "week" ? addDays(from, 6) : from)
  const step = view === "week" ? 7 : 1
  const provider = sp.provider || undefined
  const location = sp.location || undefined // a location id, or "video"

  const [appts, providers] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        ...appointmentsInWindow(from, to),
        ...(provider && { providerName: provider }),
        ...(location === "video" ? { visitType: "TELEHEALTH" as const } : location ? { locationId: Number(location) || -1 } : {}),
      },
      include: { outcomes: true, location: { select: { name: true } }, patient: { select: { id: true, firstName: true, lastName: true } } },
    }),
    prisma.appointment.findMany({ distinct: ["providerName"], select: { providerName: true }, orderBy: { providerName: "asc" } }),
  ])
  const locations = await prisma.location.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  const canVideo = can(staff.role, "telehealth:join")
  const now = new Date()
  const visits = expandAppointments(appts, from, to)
  const days = Array.from({ length: view === "week" ? 7 : 1 }, (_, i) => addDays(from, i))
  const canEdit = can(staff.role, "appointment:write")

  const href = (o: { date?: Date; view?: string; provider?: string | undefined; location?: string | undefined }) => {
    const q = new URLSearchParams()
    q.set("date", format(o.date ?? from, "yyyy-MM-dd"))
    q.set("view", o.view ?? view)
    const p = "provider" in o ? o.provider : provider
    if (p) q.set("provider", p)
    const l = "location" in o ? o.location : location
    if (l) q.set("location", l)
    return `/admin/schedule?${q}`
  }
  const pill = (on: boolean) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${on ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-foreground mr-auto">Schedule</h1>
        <div className="flex rounded-xl bg-muted p-1">
          <Link href={href({ view: "day" })} className={pill(view === "day")}>Day</Link>
          <Link href={href({ view: "week" })} className={pill(view === "week")}>Week</Link>
        </div>
        <div className="flex items-center gap-1">
          <Link href={href({ date: addDays(from, -step) })} aria-label="Previous" className="p-2 rounded-lg border border-border bg-card hover:bg-muted"><ChevronLeft className="w-4 h-4" /></Link>
          <Link href={href({ date: new Date() })} className="px-3 py-1.5 rounded-lg border border-border bg-card text-sm font-medium hover:bg-muted">Today</Link>
          <Link href={href({ date: addDays(from, step) })} aria-label="Next" className="p-2 rounded-lg border border-border bg-card hover:bg-muted"><ChevronRight className="w-4 h-4" /></Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-foreground mr-2">
          {view === "week" ? `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}` : format(from, "EEEE, MMMM d, yyyy")}
        </p>
        <span className="text-sm text-muted-foreground">· {visits.filter((v) => v.status !== "CANCELLED").length} visits</span>
        {locations.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label="Filter by location">
            {[{ id: "", name: "All locations" }, ...locations.map((l) => ({ id: String(l.id), name: l.name })), { id: "video", name: "Video visits" }].map((l) => (
              <Link key={l.id} href={href({ location: l.id || undefined })} className={`text-xs px-2.5 py-1 rounded-full border ${(location ?? "") === l.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>{l.name}</Link>
            ))}
          </div>
        )}
        <div className="ml-auto flex flex-wrap gap-1.5" aria-label="Filter by provider">
          <Link href={href({ provider: undefined })} className={`text-xs px-2.5 py-1 rounded-full border ${!provider ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>All providers</Link>
          {providers.map(({ providerName: p }) => (
            <Link key={p} href={href({ provider: p })} className={`text-xs px-2.5 py-1 rounded-full border ${provider === p ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>{p}</Link>
          ))}
        </div>
      </div>

      <div className={view === "week" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : ""}>
        {days.map((day) => {
          const dayVisits = visits.filter((v) => format(v.occurrenceDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd"))
          return (
            <section key={+day} className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
              {view === "week" && (
                <h2 className={`px-4 py-3 border-b border-border text-sm font-semibold flex items-center gap-2 ${isToday(day) ? "text-primary" : "text-foreground"}`}>
                  {format(day, "EEE, MMM d")}
                  {isToday(day) && <span className="text-[10px] font-bold uppercase rounded bg-primary/10 px-1.5 py-0.5">Today</span>}
                  <span className="ml-auto text-xs font-normal text-muted-foreground">{dayVisits.length}</span>
                </h2>
              )}
              {dayVisits.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">No visits</p>
              ) : (
                <ul className="divide-y divide-border">
                  {dayVisits.map(({ appointment: a, occurrenceDate: d, status }) => (
                    <li key={`${a.id}-${+d}`} className="flex items-center gap-3 px-4 py-3">
                      <div className="w-24 flex-shrink-0">
                        <p className="text-sm font-semibold text-foreground tabular-nums">{format(d, "h:mm a")}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">to {format(addMinutes(d, a.durationMinutes), "h:mm a")}</p>
                      </div>
                      <Link href={`/admin/patients/${a.patient.id}`} className="flex-1 min-w-0 hover:underline">
                        <p className="text-sm font-medium text-foreground truncate">{a.patient.firstName} {a.patient.lastName}</p>
                        <p className="text-xs text-muted-foreground truncate">{a.providerName}{a.location && ` · ${a.location.name}`}</p>
                      </Link>
                      {a.visitType === "TELEHEALTH" && status === "SCHEDULED" && canVideo && (
                        <JoinVideoButton appointmentId={a.id} occurrenceAt={d} durationMinutes={a.durationMinutes} base="/admin/visit" now={now} />
                      )}
                      {canEdit
                        ? <OccurrenceStatusSelect appointmentId={a.id} occurrenceAt={d.toISOString()} status={status} />
                        : <StatusBadge status={status} />}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
