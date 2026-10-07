import { format } from "date-fns"
import { FileDown } from "lucide-react"
import { formatCents } from "@/lib/billing"
import { ClaimActions, CreateClaimForm } from "./ClaimForms"

export type ClaimRow = {
  id: number; status: "DRAFT" | "SUBMITTED" | "ACCEPTED" | "REJECTED" | "PAID" | "DENIED"; controlNumber: string
  diagnosisCodes: string[]; submittedAt: Date | null; responseMessage: string | null; paidCents: number | null; createdAt: Date
  policy: { payerName: string; memberId: string }
}

export const CLAIM_STYLE: Record<ClaimRow["status"], string> = {
  DRAFT: "bg-muted text-muted-foreground",
  SUBMITTED: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300",
  ACCEPTED: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300",
  REJECTED: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300",
  PAID: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300",
  DENIED: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300",
}

export default function ClaimsPanel({
  invoiceId, claims, policies, suggestedDx, canWrite,
}: { invoiceId: number; claims: ClaimRow[]; policies: { id: number; payerName: string; memberId: string; payerId: string | null }[]; suggestedDx: string[]; canWrite: boolean }) {
  return (
    <section className="print:hidden bg-card border border-border rounded-xl shadow-sm p-5 space-y-4">
      <h2 className="text-sm font-semibold">Insurance claims</h2>
      {claims.length === 0 && <p className="text-sm text-muted-foreground">No claims filed for this invoice.</p>}
      <ul className="divide-y divide-border">
        {claims.map((c) => (
          <li key={c.id} className="py-3 space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${CLAIM_STYLE[c.status]}`}>{c.status.charAt(0) + c.status.slice(1).toLowerCase()}</span>
              <span className="font-medium">{c.policy.payerName}</span>
              <span className="font-mono text-xs text-muted-foreground">{c.controlNumber}</span>
              <span className="text-xs text-muted-foreground">Dx {c.diagnosisCodes.join(", ")}</span>
              {c.paidCents != null && <span className="text-xs font-semibold">Paid {formatCents(c.paidCents)}</span>}
              <span className="ml-auto text-xs text-muted-foreground">{c.submittedAt ? `Submitted ${format(c.submittedAt, "MMM d")}` : `Created ${format(c.createdAt, "MMM d")}`}</span>
              <a href={`/api/claims/${c.id}/x12`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"><FileDown className="w-3.5 h-3.5" /> 837P</a>
            </div>
            {c.responseMessage && <p className="text-xs text-muted-foreground">{c.responseMessage}</p>}
            {canWrite && <ClaimActions id={c.id} status={c.status} />}
          </li>
        ))}
      </ul>
      {canWrite && <CreateClaimForm invoiceId={invoiceId} policies={policies} suggestedDx={suggestedDx} />}
    </section>
  )
}
