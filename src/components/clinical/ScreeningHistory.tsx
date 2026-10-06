import { format } from "date-fns"
import { ClipboardCheck, ShieldAlert } from "lucide-react"
import { scoreScreening, SCREENINGS, type ScreeningKind } from "@/lib/screenings"

export type ScreeningRow = { id: number; type: ScreeningKind; answers: number[]; score: number; completedAt: Date }

export default function ScreeningHistory({ rows }: { rows: ScreeningRow[] }) {
  return (
    <section className="bg-card border border-border rounded-xl shadow-sm p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-2"><ClipboardCheck className="w-4 h-4 text-muted-foreground" /> Screenings</h3>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No screenings completed. Patients can complete PHQ-9 and GAD-7 from the portal.</p> : (
        <ul className="divide-y divide-border">
          {rows.map((r) => {
            const { severity, safetyFlag } = scoreScreening(r.type, r.answers)
            return (
              <li key={r.id} className="py-2.5 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-medium text-foreground w-16">{SCREENINGS[r.type].name}</span>
                <span className="tabular-nums font-semibold">{r.score}<span className="text-muted-foreground font-normal">/{SCREENINGS[r.type].max}</span></span>
                <span className="text-muted-foreground">{severity}</span>
                {safetyFlag && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 dark:bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-700 dark:text-red-300">
                    <ShieldAlert className="w-3 h-3" /> Item 9 positive
                  </span>
                )}
                <span className="ml-auto text-xs text-muted-foreground">{format(r.completedAt, "MMM d, yyyy")}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
