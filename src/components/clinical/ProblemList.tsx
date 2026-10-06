import { format } from "date-fns"
import ProblemStatusButton from "./ProblemStatusButton"

export type ProblemRow = { id: number; code: string | null; description: string; status: "ACTIVE" | "RESOLVED"; onsetDate: string | Date | null; resolvedAt: string | Date | null }

export default function ProblemList({ problems, canEdit = false }: { problems: ProblemRow[]; canEdit?: boolean }) {
  if (problems.length === 0) return <p className="text-sm text-muted-foreground">No problems recorded.</p>
  const sorted = [...problems].sort((a, b) => (a.status === b.status ? 0 : a.status === "ACTIVE" ? -1 : 1))
  return (
    <ul className="divide-y divide-border">
      {sorted.map((p) => (
        <li key={p.id} className={`flex items-center gap-3 py-3 ${p.status === "RESOLVED" ? "opacity-60" : ""}`}>
          {p.code && <span className="font-mono text-xs rounded bg-muted px-1.5 py-0.5 text-foreground/80">{p.code}</span>}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{p.description}</p>
            <p className="text-xs text-muted-foreground">
              {p.status === "ACTIVE" ? "Active" : `Resolved ${p.resolvedAt ? format(new Date(p.resolvedAt), "MMM d, yyyy") : ""}`}
              {p.onsetDate && ` · since ${format(new Date(p.onsetDate), "MMM yyyy")}`}
            </p>
          </div>
          {canEdit && <ProblemStatusButton id={p.id} status={p.status} />}
        </li>
      ))}
    </ul>
  )
}
