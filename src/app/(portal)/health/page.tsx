import { format } from "date-fns"
import { formatDob } from "@/lib/utils"
import { AlertTriangle, Download, FlaskConical, ListChecks, NotebookText, Pill } from "lucide-react"
import Immunizations from "@/components/clinical/Immunizations"
import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { BRAND } from "@/config/brand"
import VitalsView from "@/components/clinical/VitalsView"
import LabsTable from "@/components/clinical/LabsTable"
import ProblemList from "@/components/clinical/ProblemList"
import PrintButton from "@/components/portal/PrintButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Health record" }

export default async function HealthPage() {
  const patient = await requirePatient()
  const [problems, vitals, labs, immunizations, summaries, pendingLabs] = await Promise.all([
    prisma.problem.findMany({ where: { patientId: patient.id }, orderBy: { createdAt: "desc" } }),
    prisma.vital.findMany({ where: { patientId: patient.id }, orderBy: { recordedAt: "desc" }, take: 100 }),
    prisma.labResult.findMany({ where: { patientId: patient.id }, orderBy: { collectedAt: "desc" } }),
    prisma.immunization.findMany({ where: { patientId: patient.id }, orderBy: { administeredAt: "desc" } }),
    // Only signed notes, and only the plain-language summary the clinician wrote for the patient.
    prisma.clinicalNote.findMany({
      where: { patientId: patient.id, status: "SIGNED", patientSummary: { not: null } },
      select: { id: true, patientSummary: true, signedAt: true, author: { select: { name: true } } },
      orderBy: { signedAt: "desc" },
      take: 20,
    }),
    prisma.labOrder.findMany({ where: { patientId: patient.id, status: { in: ["ORDERED", "COLLECTED"] } }, orderBy: { createdAt: "desc" } }),
  ])
  const card = "bg-card border border-border rounded-2xl shadow-sm p-5 break-inside-avoid"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-foreground">Health record</h1>
          <p className="text-sm text-muted-foreground">{patient.firstName} {patient.lastName}{patient.dateOfBirth && ` · DOB ${formatDob(patient.dateOfBirth)}`}</p>
          <p className="hidden print:block text-xs text-muted-foreground mt-1">Printed from {BRAND.name} on {format(new Date(), "MMM d, yyyy")}</p>
        </div>
        <div className="print:hidden flex flex-wrap gap-2">
          <a href="/api/portal/fhir" className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted" title="Standard FHIR R4 format other apps and providers can import">
            <Download className="w-4 h-4" /> Download my data (FHIR)
          </a>
          <PrintButton />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <section className={card}>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-2"><ListChecks className="w-4 h-4 text-muted-foreground" /> Conditions</h2>
          <ProblemList problems={problems} />
        </section>
        <section className={card}>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3"><AlertTriangle className="w-4 h-4 text-red-500" /> Allergies</h2>
          {patient.allergies.length === 0 ? <p className="text-sm text-muted-foreground">No known allergies</p> : (
            <ul className="space-y-1.5">{patient.allergies.map((a) => (
              <li key={a.id} className="text-sm"><span className="font-medium text-foreground">{a.substance}</span> <span className="text-muted-foreground">· {a.severity.toLowerCase()}{a.reaction && ` · ${a.reaction}`}</span></li>
            ))}</ul>
          )}
        </section>
        <section className={card}>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3"><Pill className="w-4 h-4 text-muted-foreground" /> Medications</h2>
          {patient.prescriptions.length === 0 ? <p className="text-sm text-muted-foreground">None</p> : (
            <ul className="space-y-1.5">{patient.prescriptions.map((m) => (
              <li key={m.id} className="text-sm"><span className="font-medium text-foreground">{m.medicationName}</span> <span className="text-muted-foreground">{m.dosage} · qty {m.quantity}</span></li>
            ))}</ul>
          )}
        </section>
      </div>

      {pendingLabs.length > 0 && (
        <section className={card}>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3"><FlaskConical className="w-4 h-4 text-muted-foreground" /> Tests ordered for you</h2>
          <ul className="space-y-2">
            {pendingLabs.map((o) => (
              <li key={o.id} className="text-sm">
                <span className="font-medium text-foreground">{o.tests.join(", ")}</span>
                <span className="text-muted-foreground"> · ordered {format(o.createdAt, "MMM d")}{o.status === "COLLECTED" && " · sample collected, results pending"}</span>
                {o.instructions && <p className="text-xs text-foreground/80 mt-0.5">{o.instructions}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="visit-summaries" className={card}>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3"><NotebookText className="w-4 h-4 text-muted-foreground" /> Visit summaries</h2>
        {summaries.length === 0 ? <p className="text-sm text-muted-foreground">Summaries your care team writes after a visit will appear here.</p> : (
          <ol className="divide-y divide-border">
            {summaries.map((n) => (
              <li key={n.id} className="py-3 first:pt-0">
                <p className="text-xs text-muted-foreground mb-1">{n.signedAt && format(n.signedAt, "MMMM d, yyyy")} · {n.author.name}</p>
                <p className="text-sm text-foreground whitespace-pre-wrap">{n.patientSummary}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="space-y-3 break-inside-avoid">
        <h2 className="text-base font-semibold text-foreground">Vitals</h2>
        <VitalsView vitals={vitals} />
      </section>

      <Immunizations rows={immunizations} />

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Lab results</h2>
        <LabsTable labs={labs} />
        <p className="text-xs text-muted-foreground">Questions about a result? Send your care team a message. Flags compare each value to its reference range and aren&apos;t a diagnosis.</p>
      </section>
    </div>
  )
}
