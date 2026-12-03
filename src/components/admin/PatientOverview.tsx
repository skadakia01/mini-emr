import { format } from "date-fns"
import { Activity, CalendarClock, FlaskConical, ListChecks, Pill, ScrollText } from "lucide-react"
import { bmi, labFlag } from "@/lib/clinical-rules"
import type { ProblemRow } from "@/components/clinical/ProblemList"
import type { VitalRow } from "@/components/clinical/VitalsView"
import type { LabRow } from "@/components/clinical/LabsTable"
import type { Visit } from "./VisitsPanel"

type Props = {
  problems: ProblemRow[]; vitals: VitalRow[]; labs: LabRow[]; visits: Visit[]
  meds: { id: number; medicationName: string; dosage: string }[]
  lastNote?: { body: string; assessment: string | null; plan: string | null; subjective: string | null; createdAt: string; author: { name: string } }
  clinical: boolean
}

function Card({ icon: Icon, title, children }: { icon: typeof Activity; title: string; children: React.ReactNode }) {
  return (
    <section className="bg-card border border-border rounded-xl p-4 shadow-sm">
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">
        <Icon className="w-3.5 h-3.5" /> {title}
      </h3>
      {children}
    </section>
  )
}

/** One-screen summary a clinician reads before walking into the room. */
export default function PatientOverview({ problems, vitals, labs, visits, meds, lastNote, clinical }: Props) {
  const active = problems.filter((p) => p.status === "ACTIVE")
  const latest = vitals[0]
  const next = visits.find((v) => !v.past && v.status === "SCHEDULED")
  const abnormal = labs.filter((l) => labFlag(l.value, l.refLow, l.refHigh) !== "NORMAL").slice(0, 4)
  const empty = <p className="text-sm text-muted-foreground">None recorded</p>
  const bmiVal = latest ? bmi(latest.weightKg, latest.heightCm ?? vitals.find((v) => v.heightCm)?.heightCm) : null

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card icon={CalendarClock} title="Next visit">
        {next ? (
          <>
            <p className="text-lg font-semibold text-foreground">{format(new Date(next.occurrenceAt), "EEE, MMM d")}</p>
            <p className="text-sm text-muted-foreground">{format(new Date(next.occurrenceAt), "h:mm a")} · {next.durationMinutes} min · {next.providerName}</p>
          </>
        ) : empty}
      </Card>
      <Card icon={Pill} title="Medications">
        {meds.length ? (
          <ul className="space-y-1">{meds.map((m) => <li key={m.id} className="text-sm text-foreground">{m.medicationName} <span className="text-muted-foreground">{m.dosage}</span></li>)}</ul>
        ) : empty}
      </Card>
      {clinical && (
        <>
          <Card icon={ListChecks} title={`Active problems (${active.length})`}>
            {active.length ? (
              <ul className="space-y-1">{active.slice(0, 5).map((p) => (
                <li key={p.id} className="text-sm text-foreground">{p.code && <span className="font-mono text-xs text-muted-foreground mr-1.5">{p.code}</span>}{p.description}</li>
              ))}</ul>
            ) : empty}
          </Card>
          <Card icon={Activity} title="Latest vitals">
            {latest ? (
              <>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {latest.systolic != null && <div><dt className="text-xs text-muted-foreground">BP</dt><dd className="font-semibold tabular-nums">{latest.systolic}/{latest.diastolic}</dd></div>}
                  {latest.heartRate != null && <div><dt className="text-xs text-muted-foreground">Heart rate</dt><dd className="font-semibold tabular-nums">{latest.heartRate} bpm</dd></div>}
                  {latest.weightKg != null && <div><dt className="text-xs text-muted-foreground">Weight</dt><dd className="font-semibold tabular-nums">{latest.weightKg} kg</dd></div>}
                  {bmiVal != null && <div><dt className="text-xs text-muted-foreground">BMI</dt><dd className="font-semibold tabular-nums">{bmiVal}</dd></div>}
                  {latest.spo2 != null && <div><dt className="text-xs text-muted-foreground">SpO₂</dt><dd className="font-semibold tabular-nums">{latest.spo2}%</dd></div>}
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">{format(new Date(latest.recordedAt), "MMM d, yyyy")}</p>
              </>
            ) : empty}
          </Card>
          <Card icon={FlaskConical} title="Abnormal labs">
            {abnormal.length ? (
              <ul className="space-y-1">{abnormal.map((l) => (
                <li key={l.id} className="flex justify-between gap-2 text-sm"><span className="text-foreground">{l.testName}</span><span className="font-semibold tabular-nums">{l.value} {l.unit}</span></li>
              ))}</ul>
            ) : <p className="text-sm text-muted-foreground">No abnormal results</p>}
          </Card>
          <Card icon={ScrollText} title="Last note">
            {lastNote ? (
              <>
                <p className="text-sm text-foreground line-clamp-4 whitespace-pre-wrap">{lastNote.assessment ?? lastNote.plan ?? lastNote.subjective ?? lastNote.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">{lastNote.author.name} · {format(new Date(lastNote.createdAt), "MMM d, yyyy")}</p>
              </>
            ) : empty}
          </Card>
        </>
      )}
    </div>
  )
}
