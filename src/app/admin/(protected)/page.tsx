import Link from "next/link"
import { addDays, format, formatDistanceToNow } from "date-fns"
import { prisma } from "@/lib/prisma"
import { requireAdminPage } from "@/lib/admin-session"
import { expandAppointments, expandRefills } from "@/lib/schedule-utils"
import PatientTable from "@/components/admin/PatientTable"
import { Users, Calendar, Pill, Clock, Activity, ShieldAlert } from "lucide-react"

export const dynamic = "force-dynamic"
export const metadata = { title: "Admin" }

export default async function AdminPage() {
  await requireAdminPage()
  const now = new Date()
  const weekEnd = addDays(now, 7)

  const [patients, appointments, prescriptions, activity] = await Promise.all([
    prisma.patient.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        dateOfBirth: true,
        phone: true,
        createdAt: true,
        _count: { select: { appointments: true, prescriptions: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    // ponytail: loads every appointment/prescription to expand recurrences in memory;
    // fine to a few thousand rows, then precompute occurrences or push the window into SQL.
    prisma.appointment.findMany(),
    prisma.prescription.findMany(),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ])

  const names = new Map(patients.map((p) => [p.id, `${p.firstName} ${p.lastName}`]))
  const upcomingAppts = expandAppointments(appointments, now, weekEnd)
  const upcomingRefills = expandRefills(prescriptions, now, weekEnd)

  const stats = [
    { label: "Patients", value: patients.length, sub: "total registered", icon: Users, tint: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600" },
    { label: "Visits", value: upcomingAppts.length, sub: "next 7 days", icon: Calendar, tint: "bg-blue-50 dark:bg-blue-500/15 text-blue-600" },
    { label: "Refills", value: upcomingRefills.length, sub: "due next 7 days", icon: Pill, tint: "bg-amber-50 dark:bg-amber-500/15 text-amber-600" },
    { label: "Prescriptions", value: prescriptions.length, sub: "on file", icon: Activity, tint: "bg-green-50 dark:bg-green-500/15 text-green-600" },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Practice Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">{format(now, "EEEE, MMMM d, yyyy")}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, icon: Icon, tint }) => (
          <div key={label} className="bg-card rounded-xl border border-border p-5 shadow-sm">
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
        <section className="lg:col-span-2 bg-card rounded-xl border border-border shadow-sm">
          <h2 className="px-5 py-4 border-b border-border text-sm font-semibold text-foreground">Upcoming this week</h2>
          {upcomingAppts.length + upcomingRefills.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Nothing scheduled in the next 7 days.</p>
          ) : (
            <ul className="divide-y divide-border max-h-96 overflow-y-auto">
              {[
                ...upcomingAppts.map((o) => ({
                  key: `a-${o.appointment.id}-${+o.occurrenceDate}`,
                  date: o.occurrenceDate,
                  patientId: o.appointment.patientId,
                  title: o.appointment.providerName,
                  kind: "Visit" as const,
                })),
                ...upcomingRefills.map((o) => ({
                  key: `r-${o.prescription.id}-${+o.refillDate}`,
                  date: o.refillDate,
                  patientId: o.prescription.patientId,
                  title: `${o.prescription.medicationName} ${o.prescription.dosage}`,
                  kind: "Refill" as const,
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
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          item.kind === "Visit"
                            ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                            : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {item.kind}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="bg-card rounded-xl border border-border shadow-sm">
          <h2 className="px-5 py-4 border-b border-border text-sm font-semibold text-foreground">Recent activity</h2>
          {activity.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {activity.map((a) => (
                <li key={a.id} className="px-5 py-3 flex items-start gap-3">
                  {a.action === "LOGIN_FAILED" ? (
                    <ShieldAlert className="w-4 h-4 mt-0.5 text-red-500 flex-shrink-0" />
                  ) : (
                    <Activity className="w-4 h-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">
                      <span className="font-medium">{a.actor}</span>{" "}
                      {a.action.toLowerCase().replace("_", " ")} {a.entity}
                      {a.entityId ? ` #${a.entityId}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDistanceToNow(a.createdAt, { addSuffix: true })}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <PatientTable patients={JSON.parse(JSON.stringify(patients))} />
    </div>
  )
}
