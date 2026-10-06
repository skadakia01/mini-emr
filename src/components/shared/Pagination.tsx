import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

/** Server-rendered pager that preserves the other query params. */
export default function Pagination({
  page, pageSize, total, basePath, params,
}: { page: number; pageSize: number; total: number; basePath: string; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter(([, v]) => v) as [string, string][])
    return `${basePath}?${q}`
  }
  const btn = "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-card text-sm hover:bg-muted transition-colors"
  const off = "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-sm opacity-40 pointer-events-none"
  return (
    <nav className="flex items-center justify-between gap-3 mt-4 text-sm" aria-label="Pagination">
      <p className="text-muted-foreground">
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </p>
      <div className="flex gap-2">
        <Link href={href(page - 1)} className={page > 1 ? btn : off} aria-disabled={page <= 1}>
          <ChevronLeft className="w-4 h-4" /> Prev
        </Link>
        <Link href={href(page + 1)} className={page < pages ? btn : off} aria-disabled={page >= pages}>
          Next <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </nav>
  )
}

/** Parses ?page= safely (defaults to 1). */
export function pageParam(v: string | string[] | undefined) {
  const n = Number(Array.isArray(v) ? v[0] : v)
  return Number.isInteger(n) && n > 0 ? n : 1
}
