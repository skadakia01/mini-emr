import { format } from "date-fns"
import { ArrowDown, ArrowUp, CircleAlert, Check } from "lucide-react"
import { labFlag, type LabFlag } from "@/lib/clinical-rules"
import DeleteLabButton from "./DeleteLabButton"

export type LabRow = {
  id: number; testName: string; value: number; unit: string; refLow: number | null; refHigh: number | null; collectedAt: string | Date; note: string | null
}

// Status is always icon + word, never color alone.
const FLAG: Record<LabFlag, { label: string; icon: typeof Check; cls: string }> = {
  NORMAL: { label: "Normal", icon: Check, cls: "bg-muted text-muted-foreground" },
  LOW: { label: "Low", icon: ArrowDown, cls: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  HIGH: { label: "High", icon: ArrowUp, cls: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  CRITICAL_LOW: { label: "Critical low", icon: CircleAlert, cls: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300" },
  CRITICAL_HIGH: { label: "Critical high", icon: CircleAlert, cls: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300" },
}

export default function LabsTable({ labs, canDelete = false }: { labs: LabRow[]; canDelete?: boolean }) {
  if (labs.length === 0) {
    return <p className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground">No lab results yet.</p>
  }
  const range = (l: LabRow) =>
    l.refLow != null && l.refHigh != null ? `${l.refLow}–${l.refHigh}` : l.refLow != null ? `≥ ${l.refLow}` : l.refHigh != null ? `≤ ${l.refHigh}` : "—"
  return (
    <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Test</th>
            <th className="px-4 py-2.5 font-semibold text-right">Result</th>
            <th className="px-4 py-2.5 font-semibold">Flag</th>
            <th className="px-4 py-2.5 font-semibold">Reference</th>
            <th className="px-4 py-2.5 font-semibold">Collected</th>
            {canDelete && <th className="px-4 py-2.5" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {labs.map((l) => {
            const f = FLAG[labFlag(l.value, l.refLow, l.refHigh)]
            return (
              <tr key={l.id}>
                <td className="px-4 py-2.5">
                  <p className="font-medium text-foreground">{l.testName}</p>
                  {l.note && <p className="text-xs text-muted-foreground">{l.note}</p>}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-foreground whitespace-nowrap">{l.value} <span className="font-normal text-muted-foreground">{l.unit}</span></td>
                <td className="px-4 py-2.5">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${f.cls}`}>
                    <f.icon className="w-3 h-3" /> {f.label}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground tabular-nums whitespace-nowrap">{range(l)}</td>
                <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{format(new Date(l.collectedAt), "MMM d, yyyy")}</td>
                {canDelete && <td className="px-4 py-2.5 text-right"><DeleteLabButton id={l.id} name={l.testName} /></td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
