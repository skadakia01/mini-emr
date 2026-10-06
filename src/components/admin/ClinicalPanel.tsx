"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import { AlertTriangle, FileText, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"

export type Allergy = { id: number; substance: string; reaction: string | null; severity: "MILD" | "MODERATE" | "SEVERE" }
export type Note = { id: number; body: string; createdAt: string; author: { name: string } }

export const SEVERITY_STYLE: Record<Allergy["severity"], string> = {
  MILD: "bg-yellow-50 dark:bg-yellow-500/15 text-yellow-800 dark:text-yellow-300",
  MODERATE: "bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300",
  SEVERE: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300",
}

export default function ClinicalPanel({
  patientId, allergies, notes, canWrite,
}: { patientId: number; allergies: Allergy[]; notes: Note[]; canWrite: boolean }) {
  const router = useRouter()
  const [substance, setSubstance] = useState("")
  const [reaction, setReaction] = useState("")
  const [severity, setSeverity] = useState<Allergy["severity"]>("MODERATE")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>, ok: string, reset?: () => void) {
    setBusy(true)
    try {
      await fn()
      toast.success(ok)
      reset?.()
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const field = "rounded-lg border border-border bg-card px-3 py-2 text-sm"

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <section className="lg:col-span-2 bg-card border border-border rounded-xl shadow-sm">
        <h3 className="px-5 py-4 border-b border-border text-sm font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" /> Allergies
        </h3>
        {allergies.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">No known allergies recorded.</p>
        ) : (
          <ul className="divide-y divide-border">
            {allergies.map((a) => (
              <li key={a.id} className="px-5 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{a.substance}</p>
                  {a.reaction && <p className="text-xs text-muted-foreground">{a.reaction}</p>}
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${SEVERITY_STYLE[a.severity]}`}>{a.severity.toLowerCase()}</span>
                {canWrite && (
                  <button
                    aria-label={`Remove ${a.substance} allergy`}
                    disabled={busy}
                    onClick={() => confirm(`Remove ${a.substance} allergy?`) && run(() => apiFetch(`/api/allergies/${a.id}`, "DELETE"), "Allergy removed")}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canWrite && (
          <form
            className="px-5 py-4 border-t border-border space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              run(
                () => apiFetch(`/api/patients/${patientId}/allergies`, "POST", { substance, reaction, severity }),
                "Allergy added",
                () => { setSubstance(""); setReaction(""); setSeverity("MODERATE") },
              )
            }}
          >
            <div className="flex gap-2">
              <Input required placeholder="Substance (e.g. Penicillin)" value={substance} onChange={(e) => setSubstance(e.target.value)} aria-label="Substance" />
              <select aria-label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value as Allergy["severity"])} className={field}>
                <option value="MILD">Mild</option>
                <option value="MODERATE">Moderate</option>
                <option value="SEVERE">Severe</option>
              </select>
            </div>
            <Input placeholder="Reaction (optional)" value={reaction} onChange={(e) => setReaction(e.target.value)} aria-label="Reaction" />
            <Button type="submit" size="sm" disabled={busy || !substance.trim()}>Add allergy</Button>
          </form>
        )}
      </section>

      <section className="lg:col-span-3 bg-card border border-border rounded-xl shadow-sm">
        <h3 className="px-5 py-4 border-b border-border text-sm font-semibold flex items-center gap-2">
          <FileText className="w-4 h-4 text-muted-foreground" /> Clinical notes
          <span className="ml-auto text-xs font-normal text-muted-foreground">Append-only</span>
        </h3>
        {canWrite && (
          <form
            className="px-5 py-4 border-b border-border space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              run(() => apiFetch(`/api/patients/${patientId}/notes`, "POST", { body: note }), "Note saved", () => setNote(""))
            }}
          >
            <textarea
              required
              rows={4}
              maxLength={10_000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Write a note… (notes can't be edited once saved; add a new note to correct one)"
              aria-label="New clinical note"
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button type="submit" size="sm" disabled={busy || !note.trim()}>Save note</Button>
          </form>
        )}
        {notes.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">No notes yet.</p>
        ) : (
          <ol className="divide-y divide-border">
            {notes.map((n) => (
              <li key={n.id} className="px-5 py-4">
                <p className="text-xs text-muted-foreground mb-1.5">
                  <span className="font-medium text-foreground/80">{n.author.name}</span> · {format(new Date(n.createdAt), "MMM d, yyyy 'at' h:mm a")}
                </p>
                <p className="text-sm text-foreground whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
