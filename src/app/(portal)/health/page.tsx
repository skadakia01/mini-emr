import { format } from "date-fns"
import { AlertTriangle, ListChecks, Pill } from "lucide-react"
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
  const [problems, vitals, labs] = await Promise.all([
    prisma.problem.findMany({ where: { patientId: patient.id }, orderBy: { createdAt: "desc" } }),
    prisma.vital.findMany({ where: { patientId: patient.id }, orderBy: { recordedAt: "desc" }, take: 100 }),
    prisma.labResult.findMany({ where: { patientId: patient.id }, orderBy: { collectedAt: "desc" } }),
  ])
  const card = "bg-card border border-border rounded-2xl shadow-sm p-5 break-inside-avoid"

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-foreground">Health record</h1>
          <p className="text-sm text-muted-foreground">{patient.firstName} {patient.lastName}{patient.dateOfBirth && ` · DOB ${format(patient.dateOfBirth, "MMM d, yyyy")}`}</p>
          <p className="hidden print:block text-xs text-muted-foreground mt-1">Printed from {BRAND.name} on {format(new Date(), "MMM d, yyyy")}</p>
        </div>
        <PrintButton />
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

      <section className="space-y-3 break-inside-avoid">
        <h2 className="text-base font-semibold text-foreground">Vitals</h2>
        <VitalsView vitals={vitals} />
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Lab results</h2>
        <LabsTable labs={labs} />
        <p className="text-xs text-muted-foreground">Questions about a result? Send your care team a message. Flags compare each value to its reference range and aren&apos;t a diagnosis.</p>
      </section>
    </div>
  )
}
