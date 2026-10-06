import { format } from "date-fns"
import { Syringe } from "lucide-react"
import ImmunizationForm from "./ImmunizationForm"

export type ImmRow = { id: number; vaccine: string; cvxCode: string | null; administeredAt: Date; doseNumber: number | null; lotNumber: string | null; site: string | null }

export default function Immunizations({ rows, patientId, canWrite = false }: { rows: ImmRow[]; patientId?: number; canWrite?: boolean }) {
  return (
    <section className="bg-card border border-border rounded-xl shadow-sm p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground mb-2"><Syringe className="w-4 h-4 text-muted-foreground" /> Immunizations</h3>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">None recorded.</p> : (
        <ul className="divide-y divide-border">
          {rows.map((i) => (
            <li key={i.id} className="py-2.5 flex flex-wrap items-baseline gap-x-3 text-sm">
              <span className="font-medium text-foreground">{i.vaccine}</span>
              {i.doseNumber && <span className="text-xs text-muted-foreground">dose {i.doseNumber}</span>}
              <span className="ml-auto text-xs text-muted-foreground tabular-nums">{format(i.administeredAt, "MMM d, yyyy")}</span>
              {(i.cvxCode || i.lotNumber || i.site) && (
                <p className="w-full text-xs text-muted-foreground">
                  {[i.cvxCode && `CVX ${i.cvxCode}`, i.lotNumber && `Lot ${i.lotNumber}`, i.site].filter(Boolean).join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {canWrite && patientId && <ImmunizationForm patientId={patientId} />}
    </section>
  )
}
