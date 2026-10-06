import Link from "next/link"
import { formatDistanceToNow } from "date-fns"

export type ThreadRow = { id: number; subject: string; lastMessageAt: Date; unread: boolean; preview: string; who?: string }

export default function ThreadList({ threads, hrefBase, empty }: { threads: ThreadRow[]; hrefBase: string; empty: string }) {
  if (threads.length === 0) {
    return <p className="bg-card border border-border rounded-2xl p-12 text-center text-sm text-muted-foreground">{empty}</p>
  }
  return (
    <ul className="bg-card border border-border rounded-xl shadow-sm divide-y divide-border overflow-hidden">
      {threads.map((t) => (
        <li key={t.id}>
          <Link href={`${hrefBase}/${t.id}`} className="flex items-start gap-3 px-4 py-3.5 hover:bg-muted transition-colors">
            <span className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${t.unread ? "bg-primary" : "bg-transparent"}`} aria-label={t.unread ? "Unread" : undefined} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                {t.who && <p className={`text-sm truncate ${t.unread ? "font-semibold text-foreground" : "font-medium text-foreground/80"}`}>{t.who}</p>}
                <p className="ml-auto text-xs text-muted-foreground whitespace-nowrap">{formatDistanceToNow(t.lastMessageAt, { addSuffix: true })}</p>
              </div>
              <p className={`text-sm truncate ${t.unread ? "font-semibold text-foreground" : "text-foreground/80"}`}>{t.subject}</p>
              <p className="text-xs text-muted-foreground truncate">{t.preview}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
