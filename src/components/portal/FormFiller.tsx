"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiFetch } from "@/lib/client-fetch"
import { formByKind } from "@/config/forms"

export default function FormFiller({ kind, signerName, next, labels }: {
  kind: string; signerName: string; next: string
  labels: { signature: string; signatureHint: string; submit: string; saved: string }
}) {
  const def = formByKind(kind)!
  const router = useRouter()
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({})
  const [signature, setSignature] = useState("")
  const [busy, setBusy] = useState(false)
  const set = (id: string, v: string | boolean) => setAnswers({ ...answers, [id]: v })
  const field = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"

  return (
    <form
      className="bg-card border border-border rounded-xl shadow-sm p-6 space-y-5"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await apiFetch(`/api/portal/forms/${kind}`, "POST", { answers, signatureName: signature })
          toast.success(labels.saved)
          router.push(next)
          router.refresh()
        } catch (err) {
          toast.error((err as Error).message)
          setBusy(false)
        }
      }}
    >
      {def.text?.map((p, i) => <p key={i} className="text-sm text-foreground leading-relaxed">{p}</p>)}
      {def.fields.map((f) => (
        <div key={f.id}>
          {f.type === "agree" ? (
            <label className="flex items-start gap-3 text-sm font-medium text-foreground">
              <input type="checkbox" required checked={answers[f.id] === true} onChange={(e) => set(f.id, e.target.checked)} className="mt-0.5 w-4 h-4" />
              {f.label}
            </label>
          ) : f.type === "yesno" ? (
            <fieldset>
              <legend className="text-sm font-medium text-foreground mb-1.5">{f.label}{f.required && <span className="text-red-600" aria-hidden> *</span>}</legend>
              <div className="flex gap-4">
                {[["Yes", true], ["No", false]].map(([label, v]) => (
                  <label key={String(v)} className="flex items-center gap-2 text-sm">
                    <input type="radio" name={f.id} required={f.required} checked={answers[f.id] === v} onChange={() => set(f.id, v as boolean)} /> {label as string}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <label htmlFor={`f-${f.id}`} className="block text-sm font-medium text-foreground mb-1.5">{f.label}{f.required && <span className="text-red-600" aria-hidden> *</span>}</label>
              {f.type === "textarea"
                ? <textarea id={`f-${f.id}`} rows={3} required={f.required} maxLength={f.max} value={(answers[f.id] as string) ?? ""} onChange={(e) => set(f.id, e.target.value)} className={field} />
                : <Input id={`f-${f.id}`} required={f.required} maxLength={f.max} value={(answers[f.id] as string) ?? ""} onChange={(e) => set(f.id, e.target.value)} />}
            </>
          )}
        </div>
      ))}
      <div className="border-t border-border pt-5">
        <label htmlFor="f-signature" className="block text-sm font-semibold text-foreground mb-1.5">{labels.signature}</label>
        <Input id="f-signature" required autoComplete="name" placeholder={signerName} value={signature} onChange={(e) => setSignature(e.target.value)} className="font-serif italic text-base" />
        <p className="mt-1.5 text-xs text-muted-foreground">{labels.signatureHint}</p>
      </div>
      <Button type="submit" disabled={busy || !signature.trim()} className="w-full sm:w-auto">{labels.submit}</Button>
    </form>
  )
}
