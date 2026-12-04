import { notFound } from "next/navigation"
import Link from "next/link"
import { addDays, subDays } from "date-fns"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { actorOf, audit, parseId } from "@/lib/api"
import { expandAppointments } from "@/lib/schedule-utils"
import PatientDetailClient from "@/components/admin/PatientDetailClient"
import DocumentList from "@/components/documents/DocumentList"
import DocumentUpload from "@/components/documents/DocumentUpload"
import InsuranceList from "@/components/billing/InsuranceList"
import InsuranceForm from "@/components/billing/InsuranceForm"
import InvoiceTable from "@/components/billing/InvoiceTable"
import NewInvoiceButton from "@/components/billing/NewInvoiceButton"
import Immunizations from "@/components/clinical/Immunizations"
import ScreeningHistory from "@/components/clinical/ScreeningHistory"
import CaregiverAccess from "@/components/portal/CaregiverAccess"
import { activeProxies } from "@/lib/proxies"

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
      // Drafts are private to their author until signed.
      notes: clinical
        ? {
            where: { OR: [{ status: "SIGNED" }, { authorId: staff.id }] },
            orderBy: { createdAt: "desc" },
            include: { author: { select: { name: true } }, signedBy: { select: { name: true } } },
          }
        : false,
      problems: clinical ? { orderBy: { createdAt: "desc" } } : false,
      vitals: clinical ? { orderBy: { recordedAt: "desc" }, take: 100 } : false,
      labResults: clinical ? { orderBy: { collectedAt: "desc" }, take: 200 } : false,
      labOrders: clinical ? { orderBy: { createdAt: "desc" }, take: 50, include: { orderedBy: { select: { name: true } } } } : false,
      immunizations: clinical ? { orderBy: { administeredAt: "desc" } } : false,
      screenings: clinical ? { orderBy: { completedAt: "desc" } } : false,
      // Never select document bytes for listings.
      documents: can(staff.role, "document:read")
        ? { orderBy: { createdAt: "desc" }, select: { id: true, filename: true, mimeType: true, size: true, category: true, createdAt: true, uploadedByPatient: true, reviewedAt: true } }
        : false,
      insurancePolicies: { orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }] },
    },
  })
  if (!patient) notFound()
  // HIPAA access logging: every chart view is recorded (and shown to the patient in their access history).
  await audit(actorOf(staff), "VIEW", "Patient", patient.id)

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

  const locations = await prisma.location.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  const canDocs = can(staff.role, "document:read")
  const canBill = can(staff.role, "billing:read")
  const invoices = canBill
    ? await prisma.invoice.findMany({ where: { patientId: patient.id }, orderBy: { createdAt: "desc" }, include: { lines: true, payments: true } })
    : []
  const proxies = await activeProxies(patient.id)
  const extra = {
    overviewExtra: (
      <section className="mt-6 bg-card border border-border rounded-xl shadow-sm p-5">
        <h3 className="text-sm font-semibold text-foreground">Caregiver access</h3>
        <p className="text-xs text-muted-foreground mb-3">People who can use the portal for this patient. Verify the relationship (parent of a minor, guardian or health-care power of attorney on file) before granting. They need their own portal account.</p>
        <CaregiverAccess
          rows={proxies.map((p) => ({ id: p.id, name: `${p.proxy.firstName} ${p.proxy.lastName}`, email: p.proxy.email, relationship: p.relationship }))}
          createUrl={`/api/patients/${patient.id}/proxies`}
          revokeBase="/api/proxies/"
          canGrant={can(staff.role, "patient:write")}
          labels={{ none: "No caregivers have access.", add: "Grant access", email: "Caregiver's portal email", relationship: "Relationship", revoke: "Revoke" }}
        />
      </section>
    ),
    documents: canDocs ? (
      <div className="space-y-4">
        {can(staff.role, "document:write") && <DocumentUpload endpoint={`/api/patients/${patient.id}/documents`} />}
        <DocumentList docs={patient.documents ?? []} canDelete={can(staff.role, "document:write")} canReview={can(staff.role, "document:write")} />
      </div>
    ) : undefined,
    billing: (
      <div className="space-y-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Insurance</h3>{can(staff.role, "billing:write") && <InsuranceForm endpoint={`/api/patients/${patient.id}/insurance`} />}</div>
          <InsuranceList policies={patient.insurancePolicies} />
        </section>
        {canBill && (
          <section className="space-y-3">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Invoices</h3>{can(staff.role, "billing:write") && <NewInvoiceButton patientId={patient.id} />}</div>
            <InvoiceTable invoices={invoices} hrefBase="/admin/billing" />
          </section>
        )}
      </div>
    ),
    clinicalExtra: clinical ? (
      <div className="grid gap-6 lg:grid-cols-2 mt-6">
        <Immunizations rows={patient.immunizations ?? []} patientId={patient.id} canWrite={can(staff.role, "clinical:write")} />
        <ScreeningHistory rows={patient.screenings ?? []} />
      </div>
    ) : undefined,
  }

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
          labOrders: patient.labOrders ?? [],
          documents: undefined, immunizations: undefined, screenings: undefined, insurancePolicies: undefined,
        }))}
        visits={visits}
        locations={locations}
        extra={extra}
        perms={{
          editPatient: can(staff.role, "patient:write"),
          deletePatient: can(staff.role, "patient:delete"),
          writeAppointments: can(staff.role, "appointment:write"),
          writePrescriptions: can(staff.role, "prescription:write"),
          readClinical: clinical,
          writeClinical: can(staff.role, "clinical:write"),
          message: can(staff.role, "message:write"),
          documents: canDocs,
          fhir: clinical,
          meId: staff.id,
          orderLabs: can(staff.role, "lab:order"),
          labResults: can(staff.role, "lab:result"),
        }}
      />
    </div>
  )
}
