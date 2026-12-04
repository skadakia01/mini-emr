"use client"

import { useState } from "react"
import { formatDob } from "@/lib/utils"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import EditPatientForm from "./EditPatientForm"
import AppointmentForm from "./AppointmentForm"
import PrescriptionForm from "./PrescriptionForm"
import DeleteConfirmDialog from "./DeleteConfirmDialog"
import VisitsPanel, { type Visit } from "./VisitsPanel"
import ClinicalPanel, { SEVERITY_STYLE, type Allergy } from "./ClinicalPanel"
import NotesPanel, { type Note } from "@/components/clinical/NotesPanel"
import LabOrders, { type LabOrderRow } from "@/components/clinical/LabOrders"
import { apiFetch } from "@/lib/client-fetch"
import PatientOverview from "./PatientOverview"
import VitalsView, { type VitalRow } from "@/components/clinical/VitalsView"
import LabsTable, { type LabRow } from "@/components/clinical/LabsTable"
import ProblemList, { type ProblemRow } from "@/components/clinical/ProblemList"
import { LabForm, ProblemForm, VitalsForm } from "@/components/clinical/ChartEntryForms"
import NewThreadButton from "@/components/messages/NewThreadButton"
import {
  Mail, Phone, MapPin, Calendar, Pill, Edit2, Plus, Trash2,
  Clock, RefreshCw, Package, CalendarDays, KeyRound, ListTodo, ClipboardList, Stethoscope, AlertTriangle, LayoutGrid, HeartPulse, FlaskConical, FileText, Receipt, FileJson,
} from "lucide-react"

type Appointment = {
  id: number
  patientId: number
  providerName: string
  dateTime: string
  repeatSchedule: "NONE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY"
  endDate: string | null
  durationMinutes: number
  visitType: "IN_PERSON" | "TELEHEALTH"
  locationId: number | null
}

type Prescription = {
  id: number
  patientId: number
  medicationName: string
  dosage: string
  quantity: number
  refillDate: string
  refillSchedule: "NONE" | "MONTHLY" | "QUARTERLY"
}

type Patient = {
  id: number
  firstName: string
  lastName: string
  email: string
  dateOfBirth: string | null
  phone: string | null
  address: string | null
  appointments: Appointment[]
  prescriptions: (Prescription & { refillRequests: { status: "PENDING" | "APPROVED" | "DENIED" }[] })[]
  allergies: Allergy[]
  notes: Note[]
  problems: ProblemRow[]
  vitals: VitalRow[]
  labResults: LabRow[]
  labOrders: LabOrderRow[]
}

type Perms = {
  editPatient: boolean
  deletePatient: boolean
  writeAppointments: boolean
  writePrescriptions: boolean
  readClinical: boolean
  writeClinical: boolean
  labResults: boolean
  message: boolean
  documents: boolean
  fhir: boolean
  meId: number
  orderLabs: boolean
}

type Tab = "overview" | "appointments" | "visits" | "prescriptions" | "vitals" | "labs" | "notes" | "clinical" | "documents" | "billing"

const REPEAT_LABEL: Record<string, string> = {
  NONE: "One-time", WEEKLY: "Weekly", BIWEEKLY: "Biweekly", MONTHLY: "Monthly",
}
const REPEAT_COLOR: Record<string, string> = {
  NONE: "bg-muted text-foreground/70",
  WEEKLY: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300",
  BIWEEKLY: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300",
  MONTHLY: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300",
}
const REFILL_LABEL: Record<string, string> = {
  NONE: "One-time", MONTHLY: "Monthly", QUARTERLY: "Quarterly",
}
const REFILL_COLOR: Record<string, string> = {
  NONE: "bg-muted text-foreground/70",
  MONTHLY: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300",
  QUARTERLY: "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300",
}

function fmt(val: string | null) {
  if (!val) return "—"
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric",
  }).format(new Date(val))
}

function fmtDateTime(val: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  }).format(new Date(val))
}

export default function PatientDetailClient({ patient, visits, perms, locations, extra }: { patient: Patient; visits: Visit[]; perms: Perms; locations: { id: number; name: string }[]; extra?: Partial<Record<"documents" | "billing" | "clinicalExtra" | "overviewExtra", React.ReactNode>> }) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>("overview")
  const [sendingReset, setSendingReset] = useState(false)

  async function sendReset() {
    if (!confirm(`Email a password reset link to ${patient.email}?`)) return
    setSendingReset(true)
    try {
      await apiFetch(`/api/patients/${patient.id}/password-reset`, "POST")
      toast.success("Reset link sent")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSendingReset(false)
    }
  }

  const tabs: { id: Tab; label: string; icon: typeof Calendar; count?: number }[] = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "appointments", label: "Appointments", icon: Calendar, count: patient.appointments.length },
    { id: "visits", label: "Visits", icon: ClipboardList, count: visits.length },
    { id: "prescriptions", label: "Prescriptions", icon: Pill, count: patient.prescriptions.length },
    ...(perms.readClinical
      ? [
          { id: "vitals" as const, label: "Vitals", icon: HeartPulse, count: patient.vitals.length },
          { id: "labs" as const, label: "Labs", icon: FlaskConical, count: patient.labResults.length },
          { id: "notes" as const, label: "Notes", icon: FileText, count: patient.notes.filter((n) => n.status === "DRAFT").length || undefined },
          { id: "clinical" as const, label: "Clinical", icon: Stethoscope, count: patient.problems.filter((p) => p.status === "ACTIVE").length },
        ]
      : []),
    ...(extra?.documents ? [{ id: "documents" as const, label: "Documents", icon: FileText }] : []),
    { id: "billing", label: "Billing", icon: Receipt },
  ]

  const [editPatientOpen, setEditPatientOpen] = useState(false)
  const [apptFormOpen, setApptFormOpen] = useState(false)
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null)
  const [deletingApptId, setDeletingApptId] = useState<number | null>(null)
  const [rxFormOpen, setRxFormOpen] = useState(false)
  const [editingRx, setEditingRx] = useState<Prescription | null>(null)
  const [deletingRxId, setDeletingRxId] = useState<number | null>(null)
  const [deletingPatient, setDeletingPatient] = useState(false)

  async function deleteAppointment(id: number) {
    const res = await fetch(`/api/appointments/${id}`, { method: "DELETE" })
    if (!res.ok) throw new Error("Failed to delete appointment")
    toast.success("Appointment deleted")
    router.refresh()
  }

  async function deletePrescription(id: number) {
    const res = await fetch(`/api/prescriptions/${id}`, { method: "DELETE" })
    if (!res.ok) throw new Error("Failed to delete prescription")
    toast.success("Prescription deleted")
    router.refresh()
  }

  async function deletePatient() {
    const res = await fetch(`/api/patients/${patient.id}`, { method: "DELETE" })
    if (!res.ok) throw new Error("Failed to delete patient")
    toast.success("Patient deleted")
    router.push("/admin")
    router.refresh()
  }

  const initials = `${patient.firstName[0]}${patient.lastName[0]}`.toUpperCase()

  return (
    <div>
      {/* Patient header */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-2xl p-6 mb-6 text-white shadow-lg">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0 text-xl font-bold">
              {initials}
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                {patient.firstName} {patient.lastName}
              </h1>
              <span className="text-xs bg-white/20 text-white px-2 py-0.5 rounded-full mt-1 inline-block">
                Patient #{patient.id}
              </span>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
                <div className="flex items-center gap-1.5 text-sm text-indigo-100">
                  <Mail className="w-3.5 h-3.5 text-indigo-300" />
                  {patient.email}
                </div>
                {patient.phone && (
                  <div className="flex items-center gap-1.5 text-sm text-indigo-100">
                    <Phone className="w-3.5 h-3.5 text-indigo-300" />
                    {patient.phone}
                  </div>
                )}
                {patient.dateOfBirth && (
                  <div className="flex items-center gap-1.5 text-sm text-indigo-100">
                    <CalendarDays className="w-3.5 h-3.5 text-indigo-300" />
                    DOB: {formatDob(patient.dateOfBirth)}
                  </div>
                )}
                {patient.address && (
                  <div className="flex items-center gap-1.5 text-sm text-indigo-100">
                    <MapPin className="w-3.5 h-3.5 text-indigo-300" />
                    {patient.address}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 flex-shrink-0">
            <div className="flex gap-2 flex-wrap justify-end">
            {perms.fhir && (
              <a
                href={`/api/patients/${patient.id}/fhir`}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
                title="Export the full record as a FHIR R4 bundle"
              >
                <FileJson className="w-3.5 h-3.5" /> FHIR
              </a>
            )}
            {perms.message && (
              <NewThreadButton
                endpoint="/api/threads"
                threadHref="/admin/inbox"
                patientId={patient.id}
                label="Message"
                className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg transition-colors"
              />
            )}
            <Link
              href={`/admin/tasks?view=team&patientId=${patient.id}`}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
            >
              <ListTodo className="w-3.5 h-3.5" />
              Tasks
            </Link>
            {perms.editPatient && <>
            <button
              onClick={sendReset}
              disabled={sendingReset}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-60"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Send reset link
            </button>
            <button
              onClick={() => setEditPatientOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white/20 hover:bg-white/30 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit Patient
            </button>
            </>}
            {perms.deletePatient && (
            <button
              onClick={() => setDeletingPatient(true)}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-red-500/80 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
            )}
            </div>
            <div className="flex gap-5 text-center">
              <div>
                <p className="text-2xl font-bold">{patient.appointments.length}</p>
                <p className="text-xs text-indigo-200 mt-0.5">Appointments</p>
              </div>
              <div className="w-px bg-white/20" />
              <div>
                <p className="text-2xl font-bold">{patient.prescriptions.length}</p>
                <p className="text-xs text-indigo-200 mt-0.5">Prescriptions</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Allergy banner: visible to every role, it's a safety signal */}
      <div className={cn(
        "rounded-xl border px-4 py-3 mb-6 flex items-center gap-3 flex-wrap text-sm",
        patient.allergies.length ? "border-red-200 dark:border-red-500/30 bg-red-50/60 dark:bg-red-500/10" : "border-border bg-card",
      )}>
        <AlertTriangle className={cn("w-4 h-4", patient.allergies.length ? "text-red-600" : "text-muted-foreground")} />
        <span className="font-semibold text-foreground">Allergies:</span>
        {patient.allergies.length === 0
          ? <span className="text-muted-foreground">No known allergies</span>
          : patient.allergies.map((a) => (
              <span key={a.id} className={cn("text-xs font-semibold px-2 py-0.5 rounded-full", SEVERITY_STYLE[a.severity])}>
                {a.substance} · {a.severity.toLowerCase()}
              </span>
            ))}
      </div>

      {/* Pill tabs */}
      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-6 overflow-x-auto" role="tablist">
        {tabs.map(({ id: t, label, icon: Icon, count }) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap",
              tab === t
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground/80",
            )}
          >
            <Icon className="w-4 h-4" />
            {label}
{count !== undefined && (<span className={cn(
              "text-xs rounded-full px-2 py-0.5 font-bold transition-colors",
              tab === t ? "bg-indigo-600 text-white" : "bg-muted-foreground/15 text-muted-foreground",
            )}>
              {count}
            </span>)}
          </button>
        ))}
      </div>

      {/* Appointments tab */}
      {tab === "appointments" && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted-foreground">
              {patient.appointments.length} appointment{patient.appointments.length !== 1 ? "s" : ""} on file
            </p>
            {perms.writeAppointments && <button
              onClick={() => { setEditingAppt(null); setApptFormOpen(true) }}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Appointment
            </button>}
          </div>

          {patient.appointments.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-12 text-center shadow-sm">
              <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <Calendar className="w-6 h-6 text-muted-foreground/60" />
              </div>
              <p className="text-foreground/70 font-medium">No appointments yet</p>
              <p className="text-muted-foreground text-sm mt-1">Click &quot;Add Appointment&quot; to schedule one.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {patient.appointments.map((a) => (
                <div
                  key={a.id}
                  className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-stretch">
                    <div className="w-16 bg-indigo-600 flex flex-col items-center justify-center py-4 flex-shrink-0">
                      <span className="text-indigo-200 text-xs font-medium uppercase">
                        {new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(a.dateTime))}
                      </span>
                      <span className="text-white text-2xl font-bold leading-none mt-0.5">
                        {new Date(a.dateTime).getDate()}
                      </span>
                      <span className="text-indigo-200 text-xs mt-0.5">
                        {new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(new Date(a.dateTime))}
                      </span>
                    </div>

                    <div className="flex-1 px-5 py-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-foreground">{a.providerName}</p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">{fmtDateTime(a.dateTime)} · {a.durationMinutes} min</span>
                        </div>
                        {a.endDate && (
                          <div className="flex items-center gap-1.5 mt-1">
                            <RefreshCw className="w-3 h-3 text-muted-foreground/60" />
                            <span className="text-xs text-muted-foreground">Until {fmt(a.endDate)}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2.5 flex-shrink-0">
                        <span className={cn(
                          "text-xs font-medium px-2.5 py-1 rounded-full",
                          REPEAT_COLOR[a.repeatSchedule],
                        )}>
                          {REPEAT_LABEL[a.repeatSchedule]}
                        </span>
                        {perms.writeAppointments && <div className="flex gap-2">
                          <button
                            onClick={() => { setEditingAppt(a); setApptFormOpen(true) }}
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 px-2.5 py-1.5 rounded-lg transition-colors border border-border"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            onClick={() => setDeletingApptId(a.id)}
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 px-2.5 py-1.5 rounded-lg transition-colors border border-border"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "overview" && (
        <PatientOverview
          problems={patient.problems}
          vitals={patient.vitals}
          labs={patient.labResults}
          visits={visits}
          meds={patient.prescriptions}
          lastNote={patient.notes.find((n) => n.status === "SIGNED")}
          clinical={perms.readClinical}
        />
      )}
      {tab === "overview" && extra?.overviewExtra}

      {tab === "visits" && <VisitsPanel visits={visits} canEdit={perms.writeAppointments} />}

      {tab === "vitals" && perms.readClinical && (
        <div className="space-y-4">
          {perms.writeClinical && <VitalsForm patientId={patient.id} />}
          <VitalsView vitals={patient.vitals} />
        </div>
      )}

      {tab === "labs" && perms.readClinical && (
        <div className="space-y-4">
          <LabOrders patientId={patient.id} orders={patient.labOrders} canOrder={perms.orderLabs} canWrite={perms.labResults} />
          {perms.labResults && <LabForm patientId={patient.id} orders={patient.labOrders.filter((o) => o.status === "ORDERED" || o.status === "COLLECTED")} />}
          <LabsTable labs={patient.labResults} canDelete={perms.labResults} />
        </div>
      )}

      {tab === "clinical" && perms.readClinical && (
        <section className="bg-card border border-border rounded-xl shadow-sm p-5 mb-6">
          <h3 className="text-sm font-semibold text-foreground mb-1">Problem list</h3>
          <ProblemList problems={patient.problems} canEdit={perms.writeClinical} />
          {perms.writeClinical && <ProblemForm patientId={patient.id} />}
        </section>
      )}

      {tab === "notes" && perms.readClinical && (
        <NotesPanel patientId={patient.id} notes={patient.notes} canWrite={perms.writeClinical} meId={perms.meId} />
      )}

      {tab === "documents" && extra?.documents}
      {tab === "billing" && extra?.billing}
      {tab === "clinical" && extra?.clinicalExtra}

      {tab === "clinical" && perms.readClinical && (
        <ClinicalPanel patientId={patient.id} allergies={patient.allergies} canWrite={perms.writeClinical} />
      )}

      {/* Prescriptions tab */}
      {tab === "prescriptions" && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted-foreground">
              {patient.prescriptions.length} prescription{patient.prescriptions.length !== 1 ? "s" : ""} on file
            </p>
            {perms.writePrescriptions && <button
              onClick={() => { setEditingRx(null); setRxFormOpen(true) }}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Prescription
            </button>}
          </div>

          {patient.prescriptions.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-12 text-center shadow-sm">
              <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <Pill className="w-6 h-6 text-muted-foreground/60" />
              </div>
              <p className="text-foreground/70 font-medium">No prescriptions yet</p>
              <p className="text-muted-foreground text-sm mt-1">Click &quot;Add Prescription&quot; to add one.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {patient.prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-stretch">
                    <div className="w-2 bg-amber-500 flex-shrink-0" />
                    <div className="flex-1 px-5 py-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/30 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Pill className="w-4 h-4 text-amber-600" />
                          </div>
                          <div>
                            <p className="font-semibold text-foreground flex items-center gap-2">
                              {rx.medicationName}
                              {rx.refillRequests[0]?.status === "PENDING" && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">Refill requested</span>
                              )}
                            </p>
                            <p className="text-sm text-muted-foreground">{rx.dosage}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-5 mt-2.5 ml-12">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Package className="w-3.5 h-3.5 text-muted-foreground" />
                            Qty: {rx.quantity}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                            Next refill: {fmt(rx.refillDate)}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2.5 flex-shrink-0">
                        <span className={cn(
                          "text-xs font-medium px-2.5 py-1 rounded-full",
                          REFILL_COLOR[rx.refillSchedule],
                        )}>
                          {REFILL_LABEL[rx.refillSchedule]}
                        </span>
                        {perms.writePrescriptions && <div className="flex gap-2">
                          <button
                            onClick={() => { setEditingRx(rx); setRxFormOpen(true) }}
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 px-2.5 py-1.5 rounded-lg transition-colors border border-border"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            onClick={() => setDeletingRxId(rx.id)}
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 px-2.5 py-1.5 rounded-lg transition-colors border border-border"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Patient Dialog */}
      <Dialog open={editPatientOpen} onOpenChange={(o) => setEditPatientOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Edit Patient</DialogTitle></DialogHeader>
          <EditPatientForm patient={patient} onSuccess={() => setEditPatientOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Appointment Form Dialog */}
      <Dialog
        open={apptFormOpen}
        onOpenChange={(o) => { setApptFormOpen(o); if (!o) setEditingAppt(null) }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingAppt ? "Edit Appointment" : "Add Appointment"}</DialogTitle>
          </DialogHeader>
          <AppointmentForm
            locations={locations}
            patientId={patient.id}
            appointment={editingAppt ?? undefined}
            onSuccess={() => { setApptFormOpen(false); setEditingAppt(null) }}
          />
        </DialogContent>
      </Dialog>

      {/* Prescription Form Dialog */}
      <Dialog
        open={rxFormOpen}
        onOpenChange={(o) => { setRxFormOpen(o); if (!o) setEditingRx(null) }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingRx ? "Edit Prescription" : "Add Prescription"}</DialogTitle>
          </DialogHeader>
          <PrescriptionForm
            patientId={patient.id}
            prescription={editingRx ?? undefined}
            onSuccess={() => { setRxFormOpen(false); setEditingRx(null) }}
          />
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deletingPatient}
        onOpenChange={setDeletingPatient}
        title="Delete Patient"
        description={`Permanently delete ${patient.firstName} ${patient.lastName} and all of their appointments and prescriptions? This cannot be undone.`}
        onConfirm={deletePatient}
      />

      {/* Delete Appointment */}
      <DeleteConfirmDialog
        open={deletingApptId !== null}
        onOpenChange={(o) => { if (!o) setDeletingApptId(null) }}
        title="Delete Appointment"
        description="Are you sure you want to delete this appointment? This cannot be undone."
        onConfirm={() => deleteAppointment(deletingApptId!)}
      />

      {/* Delete Prescription */}
      <DeleteConfirmDialog
        open={deletingRxId !== null}
        onOpenChange={(o) => { if (!o) setDeletingRxId(null) }}
        title="Delete Prescription"
        description="Are you sure you want to delete this prescription? This cannot be undone."
        onConfirm={() => deletePrescription(deletingRxId!)}
      />
    </div>
  )
}
