import { format } from "date-fns"
import OccurrenceStatusSelect from "./OccurrenceStatusSelect"
import StatusBadge from "@/components/shared/StatusBadge"
import type { OccurrenceStatus } from "@/lib/schedule-utils"

export type Visit = {
  appointmentId: number
  providerName: string
  durationMinutes: number
  occurrenceAt: string
  status: OccurrenceStatus
  past: boolean // computed on the server so render stays pure
}

export default function VisitsPanel({ visits, canEdit }: { visits: Visit[]; canEdit: boolean }) {
  if (visits.length === 0) {
    return <p className="bg-card border border-border rounded-2xl p-12 text-center text-sm text-muted-foreground">No visits in the last 30 or next 60 days.</p>
  }
  return (
    <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
      <p className="px-5 py-3 text-xs text-muted-foreground border-b border-border">Last 30 days and next 60 days. Each recurring visit is tracked individually.</p>
      <ul className="divide-y divide-border">
        {visits.map((v) => {
          return (
            <li key={`${v.appointmentId}-${v.occurrenceAt}`} className={`flex items-center gap-4 px-5 py-3 ${v.past ? "" : "bg-muted/30"}`}>
              <div className="w-36 flex-shrink-0">
                <p className="text-sm font-medium text-foreground">{format(new Date(v.occurrenceAt), "EEE, MMM d")}</p>
                <p className="text-xs text-muted-foreground">{format(new Date(v.occurrenceAt), "h:mm a")} · {v.durationMinutes} min</p>
                {v.past && v.status === "SCHEDULED" && <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Not recorded</p>}
              </div>
              <p className="flex-1 min-w-0 text-sm text-foreground/80 truncate">{v.providerName}</p>
              {canEdit
                ? <OccurrenceStatusSelect appointmentId={v.appointmentId} occurrenceAt={v.occurrenceAt} status={v.status} />
                : <StatusBadge status={v.status} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
