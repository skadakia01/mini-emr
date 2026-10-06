import { ShieldCheck } from "lucide-react"

export type PolicyRow = {
  id: number; payerName: string; planName: string | null; memberId: string; groupNumber: string | null
  subscriberName: string | null; relationship: string; isPrimary: boolean; active: boolean
}

export default function InsuranceList({ policies }: { policies: PolicyRow[] }) {
  const shown = policies.filter((p) => p.active)
  if (shown.length === 0) return <p className="text-sm text-muted-foreground">No insurance on file (self-pay).</p>
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {shown.map((p) => (
        <li key={p.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <p className="font-semibold text-foreground">{p.payerName}</p>
            <span className="ml-auto text-[11px] font-semibold rounded-full bg-muted px-2 py-0.5">{p.isPrimary ? "Primary" : "Secondary"}</span>
          </div>
          {p.planName && <p className="text-sm text-muted-foreground mt-0.5">{p.planName}</p>}
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div><dt className="text-muted-foreground">Member ID</dt><dd className="font-mono text-foreground">{p.memberId}</dd></div>
            {p.groupNumber && <div><dt className="text-muted-foreground">Group</dt><dd className="font-mono text-foreground">{p.groupNumber}</dd></div>}
            {p.subscriberName && <div><dt className="text-muted-foreground">Subscriber</dt><dd className="text-foreground">{p.subscriberName} ({p.relationship.toLowerCase()})</dd></div>}
          </dl>
        </li>
      ))}
    </ul>
  )
}
