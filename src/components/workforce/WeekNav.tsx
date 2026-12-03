import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { addDays, fmtDayLabel } from "@/lib/workforce"

/** Previous / this / next week links that keep the other query params. */
export default function WeekNav({ monday, thisMonday, basePath, params = {} }: { monday: string; thisMonday: string; basePath: string; params?: Record<string, string> }) {
  const href = (week: string) => `${basePath}?${new URLSearchParams({ ...params, week })}`
  const btn = "inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm hover:bg-muted"
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={href(addDays(monday, -7))} className={btn} aria-label="Previous week"><ChevronLeft className="w-4 h-4" /></Link>
      <span className="min-w-48 text-center text-sm font-semibold text-foreground">
        {fmtDayLabel(monday, { month: "short", day: "numeric" })} – {fmtDayLabel(addDays(monday, 6), { month: "short", day: "numeric", year: "numeric" })}
      </span>
      <Link href={href(addDays(monday, 7))} className={btn} aria-label="Next week"><ChevronRight className="w-4 h-4" /></Link>
      {monday !== thisMonday && <Link href={href(thisMonday)} className={btn}>This week</Link>}
    </div>
  )
}
