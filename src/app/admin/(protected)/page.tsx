import Link from "next/link"
import { addDays, endOfDay, format, formatDistanceToNow, startOfDay, subDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { expandAppointments, expandRefills } from "@/lib/schedule-utils"
import { appointmentsInWindow, refillsInWindow } from "@/lib/search"
import OccurrenceStatusSelect from "@/components/admin/OccurrenceStatusSelect"
import RefillDecisionButtons from "@/components/admin/RefillDecisionButtons"
import JoinVideoButton from "@/components/telehealth/JoinVideoButton"
import { Users, Calendar, Pill, Clock, Activity, ShieldAlert, UserX, Inbox, ListTodo } from "lucide-react"
import TaskList from "@/components/tasks/TaskList"
import { myTasksWhere, taskInclude, toTaskRow } from "@/lib/tasks"

export const dynamic = "force-dynamic"
export const metadata = { title: "Dashboard" }

export default async function AdminPage() {
  const staff = await requireStaffPage()

  const now = new Date()
  const today = { from: startOfDay(now), to: endOfDay(now) }
  const weekEnd = addDays(now, 7)
  const canDecide = can(staff.role, "refill:decide")
  const canAudit = can(staff.role, "audit:read")
  const [patientCount, todayAppts, weekAppts, weekRx, outcomes30d, refillRequests, activity, myTasks] = await Promise.all([
    prisma.patient.count(),
    prisma.appointment.findMany({
      where: appointmentsInWindow(today.from, today.to),
      include: { outcomes: true, checkIns: true, location: { select: { name: true } }, patient: { select: { firstName: true, lastName: true } } },
    }),
    prisma.appointment.findMany({ where: appointmentsInWindow(now, weekEnd), include: { outcomes: true } }),
    prisma.prescription.findMany({ where: refillsInWindow(now, weekEnd) }),
    prisma.appointmentOutcome.groupBy({
      by: ["status"],
      where: { occurrenceAt: { gte: subDays(now, 30), lte: now } },
      _count: true,
    }),
    canDecide
      ? prisma.refillRequest.findMany({
          where: { status: "PENDING" },
          include: { prescription: { include: { patient: { select: { id: true, firstName: true, lastName: true } } } } },
          orderBy: { createdAt: "asc" },
          take: 10,
        })
      : Promise.resolve([]),
    canAudit ? prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }) : Promise.resolve([]),
    prisma.task.findMany({ where: myTasksWhere(staff), include: taskInclude, orderBy: [{ urgent: "desc" }, { dueAt: { sort: "asc", nulls: "last" } }], take: 6 }),
  ])

  const todayVisits = expandAppointments(todayAppts, today.from, today.to)
  const upcomingAppts = expandAppointments(weekAppts, now, weekEnd).filter((o) => o.status !== "CANCELLED")
  const upcomingRefills = expandRefills(weekRx, now, weekEnd)
  const patientIds = [...new Set([...upcomingAppts.map((o) => o.appointment.patientId), ...upcomingRefills.map((o) => o.prescription.patientId)])]
  const names = new Map(
    (await prisma.patient.findMany({ where: { id: { in: patientIds } }, select: { id: true, firstName: true, lastName: true } }))
      .map((p) => [p.id, `${p.firstName} ${p.lastName}`]),
  )

  const count = (s: string) => outcomes30d.find((o) => o.status === s)?._count ?? 0
  const attended = count("COMPLETED") + count("NO_SHOW")
  const noShowRate = attended ? Math.round((count("NO_SHOW") / attended) * 100) : null

  const stats = [
    { label: "Patients", value: patientCount, sub: "total registered", icon: Users, tint: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600" },
    { label: "Today", value: todayVisits.filter((v) => v.status !== "CANCELLED").length, sub: "visits scheduled", icon: Calendar, tint: "bg-blue-50 dark:bg-blue-500/15 text-blue-600" },
    { label: "Refills", value: upcomingRefills.length, sub: "due next 7 days", icon: Pill, tint: "bg-amber-50 dark:bg-amber-500/15 text-amber-600" },
    { label: "No-show rate", value: noShowRate === null ? "—" : `${noShowRate}%`, sub: "last 30 days", icon: UserX, tint: "bg-orange-50 dark:bg-orange-500/15 text-orange-600" },
  ]

  const card = "bg-card rounded-xl border border-border shadow-sm"
  const heading = "px-5 py-4 border-b border-border text-sm font-semibold text-foreground flex items-center justify-between"

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Good {now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening"}, {staff.name}</h1>
        <p className="text-sm text-muted-foreground mt-1">{format(now, "EEEE, MMMM d, yyyy")}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, icon: Icon, tint }) => (
          <div key={label} className={`${card} p-5`}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tint}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground tabular-nums">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className={`lg:col-span-2 ${card}`}>
          <h2 className={heading}>Today&apos;s visits <span className="text-xs font-normal text-muted-foreground">Mark each visit as it happens</span></h2>
          {todayVisits.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No visits today.</p>
          ) : (
            <ul className="divide-y divide-border">
              {todayVisits.map(({ appointment: a, occurrenceDate: d, status }) => {
                const p = a.patient
                return (
                  <li key={`${a.id}-${+d}`} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-20 flex-shrink-0">
                      <p className="text-sm font-semibold text-foreground tabular-nums">{format(d, "h:mm a")}</p>
                      <p className="text-xs text-muted-foreground">{a.durationMinutes ?? 30} min</p>
                    </div>
                    <Link href={`/admin/patients/${a.patientId}`} className="flex-1 min-w-0 hover:underline">
                      <p className="text-sm font-medium text-foreground truncate">{p.firstName} {p.lastName}</p>
                      <p className="text-xs text-muted-foreground truncate">{a.providerName}{a.location && ` · ${a.location.name}`}</p>
                    </Link>
                    {a.checkIns.some((c) => +c.occurrenceAt === +d) && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Checked in</span>
                    )}
                    {a.visitType === "TELEHEALTH" && status === "SCHEDULED" && can(staff.role, "telehealth:join") && (
                      <JoinVideoButton appointmentId={a.id} occurrenceAt={d} durationMinutes={a.durationMinutes} base="/admin/visit" now={now} />
                    )}
                    <OccurrenceStatusSelect appointmentId={a.id} occurrenceAt={d.toISOString()} status={status} />
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className={heading}>
            <span className="flex items-center gap-2"><Inbox className="w-4 h-4" /> Refill requests</span>
            {refillRequests.length > 0 && <span className="text-xs font-bold bg-amber-500 text-white rounded-full px-2 py-0.5">{refillRequests.length}</span>}
          </h2>
          {!canDecide ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Clinicians review refill requests.</p>
          ) : refillRequests.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No pending requests.</p>
          ) : (
            <ul className="divide-y divide-border">
              {refillRequests.map((r) => (
                <li key={r.id} className="px-5 py-3 space-y-2">
                  <div>
                    <Link href={`/admin/patients/${r.prescription.patient.id}`} className="text-sm font-medium text-foreground hover:underline">
                      {r.prescription.patient.firstName} {r.prescription.patient.lastName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {r.prescription.medicationName} {r.prescription.dosage} · {formatDistanceToNow(r.createdAt, { addSuffix: true })}
                    </p>
                    {r.note && <p className="text-xs text-foreground/70 mt-1 italic">&ldquo;{r.note}&rdquo;</p>}
                  </div>
                  <RefillDecisionButtons id={r.id} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={card}>
        <h2 className={heading}>
          <span className="flex items-center gap-2"><ListTodo className="w-4 h-4" /> My tasks</span>
          <Link href="/admin/tasks" className="text-xs font-medium text-primary hover:underline">All tasks</Link>
        </h2>
        <TaskList tasks={myTasks.map(toTaskRow)} compact />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className={`${canAudit ? "lg:col-span-2" : "lg:col-span-3"} ${card}`}>
          <h2 className={heading}>Week ahead</h2>
          {upcomingAppts.length + upcomingRefills.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Nothing scheduled in the next 7 days.</p>
          ) : (
            <ul className="divide-y divide-border max-h-96 overflow-y-auto">
              {[
                ...upcomingAppts.map((o) => ({
                  key: `a-${o.appointment.id}-${+o.occurrenceDate}`, date: o.occurrenceDate, patientId: o.appointment.patientId,
                  title: o.appointment.providerName, kind: "Visit" as const,
                })),
                ...upcomingRefills.map((o) => ({
                  key: `r-${o.prescription.id}-${+o.refillDate}`, date: o.refillDate, patientId: o.prescription.patientId,
                  title: `${o.prescription.medicationName} ${o.prescription.dosage}`, kind: "Refill" as const,
                })),
              ]
                .sort((a, b) => +a.date - +b.date)
                .map((item) => (
                  <li key={item.key}>
                    <Link href={`/admin/patients/${item.patientId}`} className="flex items-center gap-4 px-5 py-3 hover:bg-muted transition-colors">
                      <div className="w-12 text-center flex-shrink-0">
                        <p className="text-[11px] font-semibold uppercase text-muted-foreground">{format(item.date, "EEE")}</p>
                        <p className="text-lg font-bold text-foreground leading-none">{format(item.date, "d")}</p>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{names.get(item.patientId)}</p>
                        <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.kind === "Visit" ? `${format(item.date, "h:mm a")} · ${item.title}` : item.title}
                        </p>
                      </div>
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${item.kind === "Visit"
                        ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                        : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}>
                        {item.kind}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </section>

        {canAudit && (
          <section className={card}>
            <h2 className={heading}>
              Recent activity
              <Link href="/admin/audit" className="text-xs font-medium text-primary hover:underline">View all</Link>
            </h2>
            <ul className="divide-y divide-border">
              {activity.map((a) => (
                <li key={a.id} className="px-5 py-3 flex items-start gap-3">
                  {a.action === "LOGIN_FAILED"
                    ? <ShieldAlert className="w-4 h-4 mt-0.5 text-red-500 flex-shrink-0" />
                    : <Activity className="w-4 h-4 mt-0.5 text-muted-foreground flex-shrink-0" />}
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">
                      <span className="font-medium">{a.actor}</span> {a.action.toLowerCase().replaceAll("_", " ")} {a.entity}
                      {a.entityId ? ` #${a.entityId}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDistanceToNow(a.createdAt, { addSuffix: true })}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

    </div>
  )
}
