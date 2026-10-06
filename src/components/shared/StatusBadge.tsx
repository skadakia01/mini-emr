import type { OccurrenceStatus } from "@/lib/schedule-utils"

export const STATUS_LABEL: Record<OccurrenceStatus, string> = {
  SCHEDULED: "Scheduled", COMPLETED: "Completed", NO_SHOW: "No-show", CANCELLED: "Cancelled",
}
const STYLE: Record<OccurrenceStatus, string> = {
  SCHEDULED: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300",
  COMPLETED: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300",
  NO_SHOW: "bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300",
  CANCELLED: "bg-muted text-muted-foreground line-through",
}

export default function StatusBadge({ status }: { status: OccurrenceStatus }) {
  return <span className={`text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${STYLE[status]}`}>{STATUS_LABEL[status]}</span>
}
