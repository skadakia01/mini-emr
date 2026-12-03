import { format } from "date-fns"
import { FileImage, FileText } from "lucide-react"
import { CATEGORY_LABEL, type Category } from "@/lib/documents"
import DeleteDocumentButton from "./DeleteDocumentButton"
import ReviewDocumentButton from "./ReviewDocumentButton"

export type DocRow = { id: number; filename: string; mimeType: string; size: number; category: Category; createdAt: Date; uploadedByPatient: boolean; reviewedAt?: Date | null }

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export default function DocumentList({ docs, canDelete = false, canReview = false }: { docs: DocRow[]; canDelete?: boolean; canReview?: boolean }) {
  if (docs.length === 0) return <p className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground">No documents yet.</p>
  return (
    <ul className="bg-card border border-border rounded-xl shadow-sm divide-y divide-border">
      {docs.map((d) => {
        const Icon = d.mimeType.startsWith("image/") ? FileImage : FileText
        return (
          <li key={d.id} className="flex items-center gap-3 px-4 py-3">
            <Icon className="w-5 h-5 text-muted-foreground flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <a href={`/api/documents/${d.id}?inline=1`} target="_blank" rel="noopener" className="text-sm font-medium text-foreground hover:underline truncate block">{d.filename}</a>
              <p className="text-xs text-muted-foreground">
                {CATEGORY_LABEL[d.category]} · {kb(d.size)} · {format(d.createdAt, "MMM d, yyyy")}{d.uploadedByPatient && " · uploaded by patient"}
                {canReview && d.uploadedByPatient && !d.reviewedAt && <span className="ml-2 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">Needs review</span>}
              </p>
            </div>
            {canReview && d.uploadedByPatient && !d.reviewedAt && <ReviewDocumentButton id={d.id} name={d.filename} />}
            <a href={`/api/documents/${d.id}`} className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted">Download</a>
            {canDelete && <DeleteDocumentButton id={d.id} name={d.filename} />}
          </li>
        )
      })}
    </ul>
  )
}
