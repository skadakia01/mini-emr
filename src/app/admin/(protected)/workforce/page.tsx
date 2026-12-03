import Link from "next/link"
import { Download } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import { practiceTz } from "@/lib/booking"
import { ROLE_LABEL } from "@/config/roles"
import {
  LEAVE_LABEL, addDays, dayOf, decimalHours, entryMinutes, fmtDayLabel, fmtHours, fmtShortTime, isDay, mondayOf, shiftMinutes, summarizeWeek, weekRange,
} from "@/lib/workforce"
import { dbDate, fromDbDate, ptoBalance, today } from "@/lib/workforce-server"
import WeekNav from "@/components/workforce/WeekNav"
import ShiftEditor from "@/components/workforce/ShiftEditor"
import LeaveActions from "@/components/workforce/LeaveActions"
import EntriesEditor from "@/components/workforce/EntriesEditor"
import { ApproveTimesheetButton, CopyWeekButton, PtoAllowanceInput } from "@/components/workforce/WorkforceButtons"

export const dynamic = "force-dynamic"
export const metadata = { title: "Workforce" }

const TABS = { schedule: "Schedule", leave: "Time off", timesheets: "Timesheets" } as const
type Tab = keyof typeof TABS

export default async function WorkforcePage({ searchParams }: { searchParams: Promise<{ tab?: string; week?: string }> }) {
  const me = await requireStaffPage("workforce:manage")
  const sp = await searchParams
  const tab: Tab = sp.tab && sp.tab in TABS ? (sp.tab as Tab) : "schedule"
  const tz = practiceTz()
  const todayStr = today()
  const thisMonday = mondayOf(todayStr)
  const monday = mondayOf(isDay(sp.week) ? sp.week : todayStr)
  const { from, to, days } = weekRange(monday, tz)
  const now = new Date()

  const [staff, pendingCount] = await Promise.all([
    prisma.staff.findMany({ where: { active: true }, select: { id: true, name: true, role: true, ptoDaysPerYear: true }, orderBy: [{ role: "asc" }, { name: "asc" }] }),
    prisma.leaveRequest.count({ where: { status: "PENDING" } }),
  ])
  const tabLink = (t: Tab) => `/admin/workforce?tab=${t}&week=${monday}`
  const card = "bg-card border border-border rounded-xl shadow-sm"
  const th = "px-3 py-2 font-semibold"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-foreground">Workforce</h1>
          <p className="text-sm text-muted-foreground mt-1">Build the team schedule, answer time-off requests and approve timesheets. Times are in {tz.replace("_", " ")}.</p>
        </div>
        {tab !== "leave" && <WeekNav monday={monday} thisMonday={thisMonday} basePath="/admin/workforce" params={{ tab }} />}
      </div>
      <nav className="inline-flex rounded-xl bg-muted p-1" aria-label="Workforce sections">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={tabLink(t)} aria-current={tab === t ? "page" : undefined} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${tab === t ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {TABS[t]}{t === "leave" && pendingCount > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{pendingCount}</span>}
          </Link>
        ))}
      </nav>

      {tab === "schedule" && <ScheduleTab />}
      {tab === "leave" && <LeaveTab />}
      {tab === "timesheets" && <TimesheetsTab />}
    </div>
  )

  async function ScheduleTab() {
    const [shifts, leave, locations] = await Promise.all([
      prisma.shift.findMany({ where: { startsAt: { gte: from, lt: to } }, include: { location: { select: { name: true } } }, orderBy: { startsAt: "asc" } }),
      prisma.leaveRequest.findMany({ where: { status: "APPROVED", startDate: { lte: dbDate(days[6]) }, endDate: { gte: dbDate(days[0]) } } }),
      prisma.location.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    ])
    const totalFor = (id: number) => shifts.filter((s) => s.staffId === id).reduce((m, s) => m + shiftMinutes(s), 0)
    const hhmm = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d)
    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-muted-foreground">Click <strong>+</strong> to add a shift, or a shift to change it. Staff see their shifts under <strong>My schedule</strong> and get a notification.</p>
          <CopyWeekButton from={addDays(monday, -7)} to={monday} fromLabel={fmtDayLabel(addDays(monday, -7), { month: "short", day: "numeric" })} />
        </div>
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className={`${th} w-44`}>Staff</th>
                {days.map((d) => <th key={d} className={`${th} ${d === todayStr ? "text-foreground underline decoration-primary decoration-2 underline-offset-4" : ""}`}>{fmtDayLabel(d)}</th>)}
                <th className={`${th} text-right`}>Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {staff.map((s) => (
                <tr key={s.id} className="align-top">
                  <td className="px-3 py-2">
                    <p className="font-medium text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{ROLE_LABEL[s.role]}</p>
                  </td>
                  {days.map((d) => {
                    const off = leave.find((l) => l.staffId === s.id && fromDbDate(l.startDate) <= d && fromDbDate(l.endDate) >= d)
                    const dayShifts = shifts.filter((x) => x.staffId === s.id && dayOf(x.startsAt, tz) === d)
                    return (
                      <td key={d} className="px-1.5 py-2">
                        <div className="space-y-1">
                          {off ? (
                            <span className="block rounded-md bg-violet-50 dark:bg-violet-500/15 px-1.5 py-1 text-[11px] font-medium text-violet-700 dark:text-violet-300">{off.type === "PTO" ? "PTO" : LEAVE_LABEL[off.type]}</span>
                          ) : (
                            <>
                              {dayShifts.map((x) => (
                                <ShiftEditor
                                  key={x.id} staffId={s.id} staffName={s.name} day={d} dayLabel={fmtDayLabel(d)} tz={tz} locations={locations}
                                  shift={{ id: x.id, start: hhmm(x.startsAt), end: hhmm(x.endsAt), locationId: x.locationId, note: x.note, label: `${fmtShortTime(x.startsAt, tz)}–${fmtShortTime(x.endsAt, tz)}${x.location ? `\n${x.location.name}` : ""}` }}
                                />
                              ))}
                              <ShiftEditor staffId={s.id} staffName={s.name} day={d} dayLabel={fmtDayLabel(d)} tz={tz} locations={locations} />
                            </>
                          )}
                        </div>
                      </td>
                    )
                  })}
                  <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-muted-foreground">{fmtHours(totalFor(s.id))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-border bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <td className="px-3 py-2 font-semibold">On shift</td>
                {days.map((d) => <td key={d} className="px-3 py-2">{new Set(shifts.filter((x) => dayOf(x.startsAt, tz) === d).map((x) => x.staffId)).size} people</td>)}
                <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">{fmtHours(shifts.reduce((m, x) => m + shiftMinutes(x), 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    )
  }

  async function LeaveTab() {
    const year = Number(todayStr.slice(0, 4))
    const [requests, balances] = await Promise.all([
      prisma.leaveRequest.findMany({
        where: { OR: [{ status: "PENDING" }, { endDate: { gte: dbDate(addDays(todayStr, -30)) } }] },
        include: { staff: { select: { name: true, role: true } } },
        orderBy: [{ status: "asc" }, { startDate: "asc" }],
        take: 200,
      }),
      Promise.all(staff.map(async (s) => ({ s, b: await ptoBalance(s.id, year) }))),
    ])
    const pending = requests.filter((r) => r.status === "PENDING")
    const others = requests.filter((r) => r.status !== "PENDING")
    const decided = await prisma.staff.findMany({ where: { id: { in: others.map((r) => r.decidedById).filter((x): x is number => !!x) } }, select: { id: true, name: true } })
    const deciderName = new Map(decided.map((d) => [d.id, d.name]))
    const row = (r: (typeof requests)[number], actions: React.ReactNode) => (
      <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">{r.staff.name} <span className="font-normal text-muted-foreground">· {ROLE_LABEL[r.staff.role]}</span></p>
          <p className="text-xs text-muted-foreground">
            {LEAVE_LABEL[r.type]} · {fmtDayLabel(fromDbDate(r.startDate))}{+r.endDate !== +r.startDate && ` – ${fmtDayLabel(fromDbDate(r.endDate))}`} · {r.days} working day{r.days === 1 ? "" : "s"}
            {r.reason && ` · "${r.reason}"`}
            {r.status !== "PENDING" && ` · ${r.status.toLowerCase()}${r.decidedById ? ` by ${deciderName.get(r.decidedById) ?? "a manager"}` : ""}`}
          </p>
        </div>
        {actions}
      </li>
    )
    return (
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <section className={card}>
            <h2 className="px-5 py-4 border-b border-border text-sm font-semibold">Waiting for a decision ({pending.length})</h2>
            {pending.length === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">No pending requests.</p> : (
              <ul className="divide-y divide-border">{pending.map((r) => row(r, <LeaveActions id={r.id} canDecide={r.staffId !== me.id} canCancel={false} />))}</ul>
            )}
          </section>
          <section className={card}>
            <h2 className="px-5 py-4 border-b border-border text-sm font-semibold">Recent and upcoming</h2>
            {others.length === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing yet.</p> : (
              <ul className="divide-y divide-border">{others.map((r) => row(r, r.status === "APPROVED" && fromDbDate(r.startDate) > todayStr ? <LeaveActions id={r.id} canDecide={false} canCancel /> : null))}</ul>
            )}
          </section>
        </div>
        <section className={`${card} lg:col-span-2`}>
          <h2 className="px-5 py-4 border-b border-border text-sm font-semibold">PTO balances {year}</h2>
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className={th}>Staff</th><th className={`${th} text-right`}>Used</th><th className={`${th} text-right`}>Left</th><th className={`${th} text-right`}>Per year</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {balances.map(({ s, b }) => (
                <tr key={s.id}>
                  <td className="px-3 py-2">{s.name}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{b.used}{b.pending > 0 && <span className="text-muted-foreground"> +{b.pending}</span>}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${b.remaining < 2 ? "text-red-600 dark:text-red-400 font-medium" : ""}`}>{b.remaining}</td>
                  <td className="px-3 py-2"><PtoAllowanceInput staffId={s.id} value={s.ptoDaysPerYear} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-5 py-3 text-xs text-muted-foreground">Working days. &ldquo;+n&rdquo; is pending. Sick and unpaid leave don&apos;t use PTO.</p>
        </section>
      </div>
    )
  }

  async function TimesheetsTab() {
    const [entries, shifts, approvals] = await Promise.all([
      prisma.timeEntry.findMany({ where: { clockIn: { gte: from, lt: to } }, orderBy: { clockIn: "asc" } }),
      prisma.shift.findMany({ where: { startsAt: { gte: from, lt: to } } }),
      prisma.timesheetApproval.findMany({ where: { weekStart: dbDate(monday) } }),
    ])
    const approvers = new Map((await prisma.staff.findMany({ where: { id: { in: approvals.map((a) => a.approvedById) } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]))
    const rows = staff.map((s) => {
      const mine = entries.filter((e) => e.staffId === s.id)
      const sum = summarizeWeek(mine, days, tz, now)
      const scheduled = shifts.filter((x) => x.staffId === s.id).reduce((m, x) => m + shiftMinutes(x), 0)
      return { s, mine, sum, scheduled, approval: approvals.find((a) => a.staffId === s.id), open: mine.some((e) => !e.clockOut) }
    })
    const totals = rows.reduce((t, r) => ({ worked: t.worked + r.sum.total, overtime: t.overtime + r.sum.overtime, scheduled: t.scheduled + r.scheduled }), { worked: 0, overtime: 0, scheduled: 0 })
    const hhmm = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d)
    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-muted-foreground">
            Hours from clock-in/out, minus breaks. Over 40 hours in a week counts as overtime. Approving a week locks its entries.
            {" "}Team total: <strong className="text-foreground">{fmtHours(totals.worked)}</strong> worked of {fmtHours(totals.scheduled)} scheduled{totals.overtime > 0 && <>, <strong className="text-amber-700 dark:text-amber-400">{fmtHours(totals.overtime)} overtime</strong></>}.
          </p>
          <a href={`/api/timesheets/export?week=${monday}`} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted"><Download className="w-4 h-4" /> Export CSV</a>
        </div>
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full min-w-[1000px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className={th}>Staff</th>
                {days.map((d) => <th key={d} className={`${th} text-right`}>{fmtDayLabel(d, { weekday: "short", day: "numeric" })}</th>)}
                <th className={`${th} text-right`}>Worked</th>
                <th className={`${th} text-right`}>Scheduled</th>
                <th className={`${th} text-right`}>Overtime</th>
                <th className={th}>Status</th>
                <th className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ s, mine, sum, scheduled, approval, open }) => (
                <tr key={s.id}>
                  <td className="px-3 py-2"><p className="font-medium text-foreground">{s.name}</p><p className="text-xs text-muted-foreground">{ROLE_LABEL[s.role]}</p></td>
                  {days.map((d) => <td key={d} className="px-3 py-2 text-right tabular-nums text-muted-foreground">{sum.byDay[d] ? decimalHours(sum.byDay[d]) : "–"}</td>)}
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">{decimalHours(sum.total)}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${scheduled && Math.abs(sum.total - scheduled) > 60 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>{decimalHours(scheduled)}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${sum.overtime ? "font-semibold text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>{decimalHours(sum.overtime)}</td>
                  <td className="px-3 py-2 text-xs">
                    {approval ? <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300" title={`by ${approvers.get(approval.approvedById) ?? "a manager"}`}>Approved</span>
                      : open ? <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 font-semibold text-blue-700 dark:text-blue-300">Clocked in</span>
                      : mine.length ? <span className="text-muted-foreground">Not approved</span> : <span className="text-muted-foreground">No time</span>}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <EntriesEditor
                        staffId={s.id} staffName={s.name} days={days} tz={tz} locked={!!approval}
                        entries={mine.map((e) => ({ id: e.id, day: dayOf(e.clockIn, tz), in: hhmm(e.clockIn), out: e.clockOut ? hhmm(e.clockOut) : null, breakMinutes: e.breakMinutes, note: e.note, hours: fmtHours(entryMinutes(e, now)) }))}
                      />
                      {s.id !== me.id && (mine.length > 0 || approval) && <ApproveTimesheetButton staffId={s.id} weekStart={monday} approved={!!approval} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )
  }
}
