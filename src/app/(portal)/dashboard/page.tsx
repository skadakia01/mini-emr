import { addDays, format } from "date-fns"
import Link from "next/link"
import { requirePatient } from "@/lib/auth-guard"
import { expandAppointments, expandRefills } from "@/lib/schedule-utils"
import { Calendar, Pill, ArrowRight, Clock, Mail, Phone, Cake, AlertCircle, AlertTriangle, FileHeart, MessagesSquare, Receipt, FolderOpen, ClipboardCheck, Bell } from "lucide-react"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"
export const metadata = { title: "Dashboard" }

export default async function DashboardPage() {
  const patient = await requirePatient()
  const unread = await prisma.messageThread.count({ where: { patientId: patient.id, unreadByPatient: true } })

  const now = new Date()
  const weekEnd = addDays(now, 7)
  const hour = now.getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"

  const upcomingAppts = expandAppointments(patient.appointments, now, weekEnd).filter((o) => o.status !== "CANCELLED")
  const upcomingRxs = expandRefills(patient.prescriptions, now, weekEnd)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">

      {/* Hero banner */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl px-6 py-7 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_rgba(255,255,255,0.1)_0%,_transparent_60%)]" />
        <div className="relative">
          <p className="text-blue-200 text-sm font-medium mb-1">
            {format(now, "EEEE, MMMM d, yyyy")}
          </p>
          <h1 className="text-2xl font-bold">{greeting}, {patient.firstName}!</h1>
          <p className="text-blue-100 text-sm mt-1">Here&apos;s your health overview for the week.</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">This Week</span>
            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-500/15 rounded-lg flex items-center justify-center">
              <Calendar className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground">{upcomingAppts.length}</p>
          <p className="text-sm text-muted-foreground mt-0.5">appointment{upcomingAppts.length !== 1 ? "s" : ""}</p>
        </div>

        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Refills Due</span>
            <div className="w-8 h-8 bg-amber-50 dark:bg-amber-500/15 rounded-lg flex items-center justify-center">
              <Pill className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground">{upcomingRxs.length}</p>
          <p className="text-sm text-muted-foreground mt-0.5">this week</p>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-card rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total Rx</span>
            <div className="w-8 h-8 bg-green-50 dark:bg-green-500/15 rounded-lg flex items-center justify-center">
              <AlertCircle className="w-4 h-4 text-green-600" />
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground">{patient.prescriptions.length}</p>
          <p className="text-sm text-muted-foreground mt-0.5">active prescription{patient.prescriptions.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {/* Upcoming this week */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-foreground">Upcoming This Week</h2>
          <Link href="/appointments" className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
            View all <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {upcomingAppts.length === 0 && upcomingRxs.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <Calendar className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-sm font-medium">All clear this week</p>
            <p className="text-muted-foreground text-xs mt-1">No appointments or refills due in the next 7 days.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingAppts.map(({ appointment, occurrenceDate }) => (
              <div
                key={`appt-${appointment.id}-${occurrenceDate.getTime()}`}
                className="bg-card border border-border rounded-xl px-5 py-4 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground text-sm">{appointment.providerName}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {format(occurrenceDate, "EEEE, MMM d")} at {format(occurrenceDate, "h:mm a")}
                  </p>
                </div>
                <span className="text-xs bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-medium px-2.5 py-1 rounded-full flex-shrink-0">
                  Appointment
                </span>
              </div>
            ))}

            {upcomingRxs.map(({ prescription, refillDate }) => (
              <div
                key={`rx-${prescription.id}-${refillDate.getTime()}`}
                className="bg-card border border-amber-100 dark:border-amber-500/30 rounded-xl px-5 py-4 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-10 h-10 bg-amber-100 dark:bg-amber-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Pill className="w-5 h-5 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground text-sm">
                    {prescription.medicationName} <span className="text-muted-foreground font-normal">{prescription.dosage}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Refill due {format(refillDate, "EEEE, MMM d")}
                  </p>
                </div>
                <span className="text-xs bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium px-2.5 py-1 rounded-full flex-shrink-0">
                  Refill Due
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom grid: patient info + quick links */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Patient info */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
              <span className="text-white text-sm font-bold">
                {patient.firstName[0]}{patient.lastName[0]}
              </span>
            </div>
            <div>
              <p className="font-semibold text-foreground">{patient.firstName} {patient.lastName}</p>
              <p className="text-xs text-muted-foreground">Patient</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Mail className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span className="text-foreground/70 truncate">{patient.email}</span>
            </div>
            {patient.phone && (
              <div className="flex items-center gap-3 text-sm">
                <Phone className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
                <span className="text-foreground/70">{patient.phone}</span>
              </div>
            )}
            <div className="flex items-start gap-3 text-sm">
              <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <span className="text-foreground/70">
                {patient.allergies.length === 0
                  ? "No known allergies"
                  : `Allergies: ${patient.allergies.map((a) => a.substance).join(", ")}`}
              </span>
            </div>
            {patient.dateOfBirth && (
              <div className="flex items-center gap-3 text-sm">
                <Cake className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
                <span className="text-foreground/70">{format(new Date(patient.dateOfBirth), "MMM d, yyyy")}</span>
              </div>
            )}
          </div>
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-2 gap-3 content-start">
          {[
            { href: "/appointments", label: "Appointments", sub: "3-month schedule", icon: Calendar, tint: "bg-blue-50 dark:bg-blue-500/15 text-blue-600" },
            { href: "/prescriptions", label: "Medications", sub: "Refills & requests", icon: Pill, tint: "bg-amber-50 dark:bg-amber-500/15 text-amber-600" },
            { href: "/health", label: "Health record", sub: "Vitals, labs, conditions", icon: FileHeart, tint: "bg-green-50 dark:bg-green-500/15 text-green-600" },
            { href: "/messages", label: "Messages", sub: unread ? `${unread} unread` : "Ask your care team", icon: MessagesSquare, tint: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600" },
            { href: "/billing", label: "Billing", sub: "Statements & insurance", icon: Receipt, tint: "bg-orange-50 dark:bg-orange-500/15 text-orange-600" },
            { href: "/documents", label: "Documents", sub: "Upload & download", icon: FolderOpen, tint: "bg-violet-50 dark:bg-violet-500/15 text-violet-600" },
            { href: "/screenings", label: "Check-ins", sub: "PHQ-9 & GAD-7", icon: ClipboardCheck, tint: "bg-red-50 dark:bg-red-500/15 text-red-600" },
            { href: "/profile", label: "Notifications", sub: "Get alerts on this device", icon: Bell, tint: "bg-green-50 dark:bg-green-500/15 text-green-600" },
          ].map(({ href, label, sub, icon: Icon, tint }) => (
            <Link key={href} href={href} className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md hover:border-primary/30 transition-all group">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${tint}`}><Icon className="w-4 h-4" /></div>
              <p className="mt-3 font-semibold text-foreground text-sm flex items-center gap-1">{label} <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" /></p>
              <p className={`text-xs mt-0.5 ${href === "/messages" && unread ? "font-semibold text-primary" : "text-muted-foreground"}`}>{sub}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
