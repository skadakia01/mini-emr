import { format } from "date-fns"
import { Eye } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { ROLE_LABEL } from "@/config/roles"

export const dynamic = "force-dynamic"
export const metadata = { title: "Who accessed my record" }

const ACTION: Record<string, string> = {
  VIEW: "Viewed your chart", UPDATE: "Updated your details", EXPORT_FHIR: "Exported your record",
  SEND_PASSWORD_RESET: "Sent you a password reset", CREATE: "Added to your record",
}

// Patients can see every staff access to their chart and documents (HIPAA accounting of access).
export default async function AccessLogPage() {
  const patient = await requirePatient()
  const docIds = (await prisma.document.findMany({ where: { patientId: patient.id }, select: { id: true } })).map((d) => d.id)
  const rows = await prisma.auditLog.findMany({
    where: {
      actor: { startsWith: "staff:" },
      OR: [{ entity: "Patient", entityId: patient.id }, { entity: "Document", entityId: { in: docIds } }],
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  })
  const staffIds = [...new Set(rows.map((r) => Number(r.actor.slice(6))))]
  const staff = new Map((await prisma.staff.findMany({ where: { id: { in: staffIds } }, select: { id: true, name: true, role: true } })).map((s) => [`staff:${s.id}`, s]))

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Who accessed my record</h1>
        <p className="text-sm text-muted-foreground">Every time a member of staff opens your chart or a document, it&apos;s recorded here. Questions? Send us a message.</p>
      </div>
      {rows.length === 0 ? <p className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground">No staff access recorded yet.</p> : (
        <ul className="bg-card border border-border rounded-xl divide-y divide-border">
          {rows.map((r) => {
            const s = staff.get(r.actor)
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <Eye className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-foreground"><span className="font-medium">{s?.name ?? "Staff member"}</span>{s && <span className="text-muted-foreground"> · {ROLE_LABEL[s.role]}</span>}</p>
                  <p className="text-xs text-muted-foreground">{r.entity === "Document" ? (r.action === "VIEW" ? "Opened a document" : `${r.action.toLowerCase()} a document`) : ACTION[r.action] ?? r.action.toLowerCase().replaceAll("_", " ")}</p>
                </div>
                <time className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{format(r.createdAt, "MMM d, yyyy h:mm a")}</time>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
