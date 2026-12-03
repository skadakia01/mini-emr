"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import { FilePen, FileSignature, Lock, PenLine, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"
import { NOTE_TEMPLATES, SECTION_LABEL, type NoteSection, type NoteTemplate } from "@/config/note-templates"

export type Note = {
  id: number
  template: NoteTemplate | null
  body: string
  subjective: string | null
  objective: string | null
  assessment: string | null
  plan: string | null
  patientSummary: string | null
  status: "DRAFT" | "SIGNED"
  signedAt: string | null
  amendsNoteId: number | null
  authorId: number
  createdAt: string
  updatedAt: string
  author: { name: string }
  signedBy: { name: string } | null
}

type Draft = { template: NoteTemplate; body: string; patientSummary: string } & Record<NoteSection, string>
const SECTIONS: NoteSection[] = ["subjective", "objective", "assessment", "plan"]
const empty = (template: NoteTemplate = "SOAP"): Draft => ({ template, body: "", subjective: "", objective: "", assessment: "", plan: "", patientSummary: "" })
const fromNote = (n: Note): Draft => ({
  template: n.template ?? "QUICK", body: n.body, patientSummary: n.patientSummary ?? "",
  subjective: n.subjective ?? "", objective: n.objective ?? "", assessment: n.assessment ?? "", plan: n.plan ?? "",
})
const field = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"

function NoteEditor({ initial, onSave, onCancel, busy, amending }: {
  initial: Draft; busy: boolean; amending?: boolean
  onSave: (d: Draft, sign: boolean) => void; onCancel?: () => void
}) {
  const [d, setD] = useState(initial)
  const tpl = NOTE_TEMPLATES[d.template]
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value })
  const hasText = [d.body, ...SECTIONS.map((s) => d[s])].some((x) => x.trim())
  return (
    <form className="space-y-3" onSubmit={(e) => e.preventDefault()}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-medium text-muted-foreground" htmlFor="note-template">Template</label>
        <select id="note-template" value={d.template} onChange={set("template")} className="rounded-lg border border-border bg-card px-2 py-1.5 text-sm">
          {(Object.keys(NOTE_TEMPLATES) as NoteTemplate[]).map((t) => <option key={t} value={t}>{NOTE_TEMPLATES[t].label}</option>)}
        </select>
        {amending && <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Amendment: the original stays unchanged</span>}
      </div>
      {SECTIONS.filter((s) => tpl.sections[s] || d[s]).map((s) => (
        <div key={s}>
          <label htmlFor={`note-${s}`} className="block text-xs font-semibold text-foreground mb-1">{SECTION_LABEL[s]}</label>
          <textarea id={`note-${s}`} rows={3} maxLength={10_000} value={d[s]} onChange={set(s)} placeholder={tpl.sections[s]} className={field} />
        </div>
      ))}
      {(d.template === "QUICK" || d.body) && (
        <div>
          <label htmlFor="note-body" className="block text-xs font-semibold text-foreground mb-1">Note</label>
          <textarea id="note-body" rows={4} maxLength={10_000} value={d.body} onChange={set("body")} className={field} />
        </div>
      )}
      <div>
        <label htmlFor="note-summary" className="block text-xs font-semibold text-foreground mb-1">After-visit summary for the patient <span className="font-normal text-muted-foreground">(optional, plain language; shown in their portal once signed)</span></label>
        <textarea id="note-summary" rows={3} maxLength={5000} value={d.patientSummary} onChange={set("patientSummary")} placeholder="What we found, what to do next, when to come back or call us." className={field} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={busy || !hasText} onClick={() => confirm("Sign this note? Signed notes are locked; corrections become amendments.") && onSave(d, true)}>
          <FileSignature className="w-4 h-4" /> Sign
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={busy || !hasText} onClick={() => onSave(d, false)}>Save draft</Button>
        {onCancel && <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  )
}

function NoteBody({ n }: { n: Note }) {
  return (
    <div className="space-y-2">
      {SECTIONS.filter((s) => n[s]).map((s) => (
        <div key={s}>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{SECTION_LABEL[s]}</p>
          <p className="text-sm text-foreground whitespace-pre-wrap">{n[s]}</p>
        </div>
      ))}
      {n.body && <p className="text-sm text-foreground whitespace-pre-wrap">{n.body}</p>}
      {n.patientSummary && (
        <div className="rounded-lg bg-muted px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Shared with patient</p>
          <p className="text-sm text-foreground whitespace-pre-wrap">{n.patientSummary}</p>
        </div>
      )}
    </div>
  )
}

export default function NotesPanel({ patientId, notes, canWrite, meId }: { patientId: number; notes: Note[]; canWrite: boolean; meId: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [composing, setComposing] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [amending, setAmending] = useState<number | null>(null)

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(ok)
      setComposing(false); setEditing(null); setAmending(null)
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const payload = (d: Draft) => ({ template: d.template, body: d.body, patientSummary: d.patientSummary, ...Object.fromEntries(SECTIONS.map((s) => [s, d[s]])) })

  const amendmentsOf = (id: number) => notes.filter((n) => n.amendsNoteId === id).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
  const top = notes.filter((n) => !n.amendsNoteId || !notes.some((o) => o.id === n.amendsNoteId))

  const header = (n: Note) => (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-2">
      {n.status === "SIGNED"
        ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300"><Lock className="w-3 h-3" /> Signed</span>
        : <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300"><FilePen className="w-3 h-3" /> Draft</span>}
      {n.template && <span>{NOTE_TEMPLATES[n.template].label}</span>}
      <span>· {n.author.name} · {format(new Date(n.createdAt), "MMM d, yyyy h:mm a")}</span>
      {n.status === "SIGNED" && n.signedAt && <span>· signed {n.signedBy ? `by ${n.signedBy.name} ` : ""}{format(new Date(n.signedAt), "MMM d, yyyy h:mm a")}</span>}
    </div>
  )

  return (
    <section className="bg-card border border-border rounded-xl shadow-sm">
      <div className="px-5 py-4 border-b border-border flex items-center gap-2">
        <h3 className="text-sm font-semibold">Clinical notes</h3>
        <span className="text-xs text-muted-foreground">Drafts are private to their author until signed. Signed notes are locked.</span>
        {canWrite && !composing && <Button size="sm" className="ml-auto" onClick={() => setComposing(true)}><PenLine className="w-4 h-4" /> New note</Button>}
      </div>

      {composing && (
        <div className="px-5 py-4 border-b border-border">
          <NoteEditor initial={empty()} busy={busy} onCancel={() => setComposing(false)}
            onSave={(d, sign) => run(() => apiFetch(`/api/patients/${patientId}/notes`, "POST", { ...payload(d), sign }), sign ? "Note signed" : "Draft saved")} />
        </div>
      )}

      {top.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted-foreground text-center">No notes yet.</p>
      ) : (
        <ol className="divide-y divide-border">
          {top.map((n) => (
            <li key={n.id} className="px-5 py-4">
              {header(n)}
              {editing === n.id ? (
                <NoteEditor initial={fromNote(n)} busy={busy} onCancel={() => setEditing(null)}
                  onSave={(d, sign) => run(() => apiFetch(`/api/notes/${n.id}`, "PATCH", { ...payload(d), sign }), sign ? "Note signed" : "Draft updated")} />
              ) : (
                <NoteBody n={n} />
              )}

              {amendmentsOf(n.id).map((a) => (
                <div key={a.id} className="mt-3 ml-4 border-l-2 border-amber-300 dark:border-amber-500/50 pl-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">Amendment</p>
                  {header(a)}
                  {editing === a.id ? (
                    <NoteEditor initial={fromNote(a)} busy={busy} amending onCancel={() => setEditing(null)}
                      onSave={(d, sign) => run(() => apiFetch(`/api/notes/${a.id}`, "PATCH", { ...payload(d), sign }), sign ? "Amendment signed" : "Draft updated")} />
                  ) : <NoteBody n={a} />}
                  {canWrite && a.status === "DRAFT" && a.authorId === meId && editing !== a.id && (
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing(a.id)}>Edit draft</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm("Discard this draft?") && run(() => apiFetch(`/api/notes/${a.id}`, "DELETE"), "Draft discarded")}><Trash2 className="w-4 h-4" /> Discard</Button>
                    </div>
                  )}
                </div>
              ))}

              {amending === n.id && (
                <div className="mt-3 ml-4 border-l-2 border-amber-300 pl-4">
                  <NoteEditor initial={empty("QUICK")} busy={busy} amending onCancel={() => setAmending(null)}
                    onSave={(d, sign) => run(() => apiFetch(`/api/patients/${patientId}/notes`, "POST", { ...payload(d), sign, amendsNoteId: n.id }), sign ? "Amendment signed" : "Amendment draft saved")} />
                </div>
              )}

              {canWrite && editing !== n.id && amending !== n.id && (
                <div className="mt-3 flex gap-2">
                  {n.status === "DRAFT" && n.authorId === meId && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setEditing(n.id)}>Edit draft</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm("Discard this draft?") && run(() => apiFetch(`/api/notes/${n.id}`, "DELETE"), "Draft discarded")}><Trash2 className="w-4 h-4" /> Discard</Button>
                    </>
                  )}
                  {n.status === "SIGNED" && <Button size="sm" variant="ghost" onClick={() => setAmending(n.id)}>Amend</Button>}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
