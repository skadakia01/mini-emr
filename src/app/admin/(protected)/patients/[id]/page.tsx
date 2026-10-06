import { notFound } from "next/navigation"
import Link from "next/link"
import { addDays, subDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { parseId } from "@/lib/api"
import { expandAppointments } from "@/lib/schedule-utils"
import PatientDetailClient from "@/components/admin/PatientDetailClient"

export const dynamic = "force-dynamic"
export const metadata = { title: "Patient" }

export default async function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffPage("patient:read")
  const id = parseId((await params).id)
  if (!id) notFound()

  const clinical = can(staff.role, "clinical:read")
  const patient = await prisma.patient.findUnique({
    where: { id },
    omit: { password: true },
    include: {
      appointments: { orderBy: { dateTime: "asc" }, include: { outcomes: true } },
      prescriptions: {
        orderBy: { refillDate: "asc" },
        include: { refillRequests: { orderBy: { createdAt: "desc" }, take: 1 } },
      },
      allergies: { orderBy: { createdAt: "asc" } },
      notes: clinical
        ? { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } }
        : false,
      problems: clinical ? { orderBy: { createdAt: "desc" } } : false,
      vitals: clinical ? { orderBy: { recordedAt: "desc" }, take: 100 } : false,
      labResults: clinical ? { orderBy: { collectedAt: "desc" }, take: 200 } : false,
    },
  })
  if (!patient) notFound()

  // Visit log: last 30 days + next 60, one row per occurrence with its status.
  const now = new Date()
  const visits = expandAppointments(patient.appointments, subDays(now, 30), addDays(now, 60)).map((o) => ({
    appointmentId: o.appointment.id,
    providerName: o.appointment.providerName,
    durationMinutes: o.appointment.durationMinutes,
    occurrenceAt: o.occurrenceDate.toISOString(),
    status: o.status,
    past: o.occurrenceDate < now,
  }))

  return (
    <div>
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6">
        ← Back to Patients
      </Link>
      <PatientDetailClient
        patient={JSON.parse(JSON.stringify({
          ...patient,
          notes: patient.notes ?? [],
          problems: patient.problems ?? [],
          vitals: patient.vitals ?? [],
          labResults: patient.labResults ?? [],
        }))}
        visits={visits}
        perms={{
          editPatient: can(staff.role, "patient:write"),
          deletePatient: can(staff.role, "patient:delete"),
          writeAppointments: can(staff.role, "appointment:write"),
          writePrescriptions: can(staff.role, "prescription:write"),
          readClinical: clinical,
          writeClinical: can(staff.role, "clinical:write"),
          message: can(staff.role, "message:write"),
        }}
      />
    </div>
  )
}
