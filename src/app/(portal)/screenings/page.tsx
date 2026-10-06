import { format } from "date-fns"
import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { SCREENINGS } from "@/lib/screenings"
import ScreeningForm from "@/components/portal/ScreeningForm"

export const dynamic = "force-dynamic"
export const metadata = { title: "Check-ins" }

export default async function ScreeningsPage() {
  const patient = await requirePatient()
  const history = await prisma.screening.findMany({ where: { patientId: patient.id }, orderBy: { completedAt: "desc" }, take: 10 })
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Mental health check-ins</h1>
        <p className="text-sm text-muted-foreground">Short, standard questionnaires your care team uses to track how you&apos;re doing. Your answers go into your record.</p>
      </div>
      <ScreeningForm />
      {history.length > 0 && (
        <section className="bg-card border border-border rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-foreground mb-2">Your past check-ins</h2>
          <ul className="divide-y divide-border text-sm">
            {history.map((h) => (
              <li key={h.id} className="py-2 flex justify-between">
                <span className="text-foreground">{SCREENINGS[h.type].name}</span>
                <span className="tabular-nums text-muted-foreground">score {h.score} · {format(h.completedAt, "MMM d, yyyy")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
