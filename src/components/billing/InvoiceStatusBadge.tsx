const STYLE = {
  DRAFT: "bg-muted text-muted-foreground",
  OPEN: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300",
  PAID: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300",
  VOID: "bg-muted text-muted-foreground line-through",
} as const

export default function InvoiceStatusBadge({ status }: { status: keyof typeof STYLE }) {
  return <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STYLE[status]}`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>
}
