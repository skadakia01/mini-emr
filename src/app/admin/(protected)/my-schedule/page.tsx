import { CalendarDays, Clock, Plane, Timer } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import { practiceTz } from "@/lib/booking"
import { LEAVE_LABEL, LEAVE_NOTICE_DAYS, addDays, dayOf, entryMinutes, fmtDayLabel, fmtHours, fmtTime, isDay, mondayOf, shiftMinutes, summarizeWeek, weekRange } from "@/lib/workforce"
import { dbDate, fromDbDate, ptoBalance, today } from "@/lib/workforce-server"
import WeekNav from "@/components/workforce/WeekNav"
import LeaveRequestForm from "@/components/workforce/LeaveRequestForm"
import LeaveActions from "@/components/workforce/LeaveActions"

export const dynamic = "force-dynamic"
export const metadata = { title: "My schedule" }

const STATUS_STYLE = {
  PENDING: "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300",
  APPROVED: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  DENIED: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300",
  CANCELLED: "bg-muted text-muted-foreground",
} as const

export default async function MySchedulePage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await requireStaffPage("workforce:self")
  const tz = practiceTz()
  const now = new Date()
  const todayStr = today()
  const thisMonday = mondayOf(todayStr)
  const week = (await searchParams).week
  const monday = mondayOf(isDay(week) ? week : todayStr)
  const { from, to, days } = weekRange(monday, tz)

  const [shifts, entries, leave, balance] = await Promise.all([
    prisma.shift.findMany({ where: { staffId: me.id, startsAt: { gte: from, lt: to } }, include: { location: { select: { name: true } } }, orderBy: { startsAt: "asc" } }),
    prisma.timeEntry.findMany({ where: { staffId: me.id, clockIn: { gte: from, lt: to } }, orderBy: { clockIn: "asc" } }),
    prisma.leaveRequest.findMany({ where: { staffId: me.id, endDate: { gte: dbDate(addDays(todayStr, -90)) } }, orderBy: { startDate: "desc" }, take: 30 }),
    ptoBalance(me.id, Number(todayStr.slice(0, 4))),
  ])
  const worked = summarizeWeek(entries, days, tz, now)
  const scheduled = shifts.reduce((m, s) => m + shiftMinutes(s), 0)
  const leaveOn = (day: string) => leave.find((l) => l.status === "APPROVED" && fromDbDate(l.startDate) <= day && fromDbDate(l.endDate) >= day)
  const card = "bg-card border border-border rounded-xl shadow-sm"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-foreground">My schedule</h1>
          <p className="text-sm text-muted-foreground mt-1">Your shifts, hours worked and time off. Times are in {tz.replace("_", " ")}.</p>
        </div>
        <WeekNav monday={monday} thisMonday={thisMonday} basePath="/admin/my-schedule" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: CalendarDays, label: "Scheduled", value: fmtHours(scheduled), sub: `${shifts.length} shift${shifts.length === 1 ? "" : "s"}` },
          { icon: Timer, label: "Worked", value: fmtHours(worked.total), sub: worked.overtime ? `${fmtHours(worked.overtime)} overtime` : "this week" },
          { icon: Plane, label: "PTO left", value: `${balance.remaining} days`, sub: `of ${balance.allowance} · ${balance.pending} pending` },
          { icon: Clock, label: "Today", value: fmtHours(worked.byDay[todayStr] ?? 0), sub: entries.some((e) => !e.clockOut) ? "clocked in now" : "not clocked in" },
        ].map(({ icon: Icon, label, value, sub }) => (
          <div key={label} className={`${card} p-5`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</span>
              <Icon className="w-4 h-4 text-muted-foreground" aria-hidden />
            </div>
            <p className="text-2xl font-bold text-foreground tabular-nums">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      <section className={card} aria-labelledby="week-heading">
        <h2 id="week-heading" className="px-5 py-4 border-b border-border text-sm font-semibold">Week at a glance</h2>
        <ul className="divide-y divide-border">
          {days.map((day) => {
            const dayShifts = shifts.filter((s) => dayOf(s.startsAt, tz) === day)
            const off = leaveOn(day)
            return (
              <li key={day} className={`flex flex-wrap items-center gap-4 px-5 py-3 border-l-4 ${day === todayStr ? "border-l-primary" : "border-l-transparent"}`}>
                <div className="w-28 flex-shrink-0">
                  <p className="text-sm font-semibold text-foreground">{fmtDayLabel(day, { weekday: "long" })}</p>
                  <p className="text-xs text-muted-foreground">{fmtDayLabel(day, { month: "short", day: "numeric" })}{day === todayStr && " · today"}</p>
                </div>
                <div className="flex flex-1 flex-wrap gap-2">
                  {off && <span className="rounded-lg bg-violet-50 dark:bg-violet-500/15 px-3 py-1.5 text-sm font-medium text-violet-700 dark:text-violet-300">{LEAVE_LABEL[off.type]}</span>}
                  {dayShifts.map((s) => (
                    <span key={s.id} className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm">
                      <strong className="tabular-nums">{fmtTime(s.startsAt, tz)} – {fmtTime(s.endsAt, tz)}</strong>
                      {s.location && <span className="text-muted-foreground"> · {s.location.name}</span>}
                      {s.note && <span className="text-muted-foreground"> · {s.note}</span>}
                    </span>
                  ))}
                  {!off && dayShifts.length === 0 && <span className="text-sm text-muted-foreground">Off</span>}
                </div>
                <span className="text-sm tabular-nums text-muted-foreground" title="Hours worked">{worked.byDay[day] ? fmtHours(worked.byDay[day]) : ""}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className={`${card} lg:col-span-2 p-5`} aria-labelledby="request-heading">
          <h2 id="request-heading" className="text-sm font-semibold mb-1">Request time off</h2>
          <p className="text-xs text-muted-foreground mb-4">Your manager approves it. Planned time off needs {LEAVE_NOTICE_DAYS} days&apos; notice.</p>
          <LeaveRequestForm earliest={addDays(todayStr, LEAVE_NOTICE_DAYS)} today={todayStr} />
        </section>
        <section className={`${card} lg:col-span-3`} aria-labelledby="requests-heading">
          <h2 id="requests-heading" className="px-5 py-4 border-b border-border text-sm font-semibold">My requests</h2>
          {leave.length === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">No time-off requests yet.</p> : (
            <ul className="divide-y divide-border">
              {leave.map((l) => {
                const start = fromDbDate(l.startDate)
                const canCancel = l.status === "PENDING" || (l.status === "APPROVED" && start > todayStr)
                return (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{LEAVE_LABEL[l.type]} · {fmtDayLabel(start)}{l.endDate.getTime() !== l.startDate.getTime() && ` – ${fmtDayLabel(fromDbDate(l.endDate))}`}</p>
                      <p className="text-xs text-muted-foreground">{l.days} working day{l.days === 1 ? "" : "s"}{l.reason && ` · ${l.reason}`}{l.decisionNote && ` · Manager: ${l.decisionNote}`}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[l.status]}`}>{l.status.toLowerCase()}</span>
                    {canCancel && <LeaveActions id={l.id} canDecide={false} canCancel />}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <section className={card} aria-labelledby="entries-heading">
        <h2 id="entries-heading" className="px-5 py-4 border-b border-border text-sm font-semibold">My time entries this week</h2>
        {entries.length === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">No time recorded this week. Use <strong>Clock in</strong> at the top of the screen when you start.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-5 py-2 font-semibold">Day</th><th className="px-5 py-2 font-semibold">In</th><th className="px-5 py-2 font-semibold">Out</th><th className="px-5 py-2 font-semibold">Break</th><th className="px-5 py-2 font-semibold text-right">Hours</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="px-5 py-2">{fmtDayLabel(dayOf(e.clockIn, tz))}</td>
                  <td className="px-5 py-2 tabular-nums">{fmtTime(e.clockIn, tz)}</td>
                  <td className="px-5 py-2 tabular-nums">{e.clockOut ? fmtTime(e.clockOut, tz) : <span className="font-medium text-emerald-700 dark:text-emerald-400">clocked in</span>}</td>
                  <td className="px-5 py-2 tabular-nums">{e.breakMinutes} min</td>
                  <td className="px-5 py-2 tabular-nums text-right">{fmtHours(entryMinutes(e, now))}{e.editedById && <span className="ml-1 text-xs text-muted-foreground" title="Corrected by a manager">*</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
