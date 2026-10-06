"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { LifeBuoy, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"
import { FREQUENCY, SCREENINGS, type ScreeningKind } from "@/lib/screenings"

type Result = { score: number; severity: string; safetyFlag: boolean }

export default function ScreeningForm() {
  const router = useRouter()
  const [type, setType] = useState<ScreeningKind>("PHQ9")
  const [answers, setAnswers] = useState<(number | null)[]>(Array(9).fill(null))
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const def = SCREENINGS[type]
  const pick = (t: ScreeningKind) => { setType(t); setAnswers(Array(SCREENINGS[t].questions.length).fill(null)); setResult(null) }
  // Item 9 is evaluated client-side too, so crisis resources appear instantly, not only after submit.
  const item9 = type === "PHQ9" && (answers[8] ?? 0) > 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const { data } = await apiFetch<{ data: Result }>("/api/portal/screenings", "POST", { type, answers })
      setResult(data)
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const crisis = (
    <div role="alert" className="rounded-2xl border-2 border-red-300 dark:border-red-500/50 bg-red-50 dark:bg-red-500/10 p-5 space-y-2">
      <p className="flex items-center gap-2 font-semibold text-red-800 dark:text-red-200"><LifeBuoy className="w-5 h-5" /> You don&apos;t have to go through this alone</p>
      <p className="text-sm text-red-900 dark:text-red-100">If you are thinking about hurting yourself, please reach out now:</p>
      <ul className="text-sm text-red-900 dark:text-red-100 space-y-1">
        <li className="flex items-center gap-2"><Phone className="w-4 h-4" /> Call or text <a href="tel:988" className="font-bold underline">988</a> (Suicide & Crisis Lifeline, 24/7)</li>
        <li className="flex items-center gap-2"><Phone className="w-4 h-4" /> If you are in immediate danger, call <a href="tel:911" className="font-bold underline">911</a></li>
      </ul>
      {result && <p className="text-sm text-red-900 dark:text-red-100">We&apos;ve let your care team know, and someone will follow up with you.</p>}
    </div>
  )

  if (result) {
    return (
      <div className="space-y-4">
        {result.safetyFlag && crisis}
        <section className="bg-card border border-border rounded-2xl p-6 text-center">
          <p className="text-sm text-muted-foreground">{def.name} score</p>
          <p className="text-5xl font-bold tabular-nums text-foreground my-2">{result.score}<span className="text-xl text-muted-foreground">/{def.max}</span></p>
          <p className="font-medium text-foreground">{result.severity}</p>
          <p className="text-xs text-muted-foreground mt-3 max-w-sm mx-auto">This is a screening, not a diagnosis. Your care team will review it with you.</p>
          <Button variant="outline" className="mt-4" onClick={() => pick(type)}>Take another check-in</Button>
        </section>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex rounded-xl bg-muted p-1 w-fit" role="tablist">
        {(Object.keys(SCREENINGS) as ScreeningKind[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={type === t} onClick={() => pick(t)} className={`px-4 py-1.5 rounded-lg text-sm font-medium ${type === t ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}>
            {SCREENINGS[t].name}
          </button>
        ))}
      </div>
      <p className="text-sm font-medium text-foreground">{def.prompt}</p>
      <ol className="space-y-4">
        {def.questions.map((q, i) => (
          <li key={q} className="bg-card border border-border rounded-xl p-4">
            <fieldset>
              <legend className="text-sm text-foreground mb-3"><span className="font-semibold mr-1">{i + 1}.</span>{q}</legend>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FREQUENCY.map((label, v) => (
                  <label key={label} className={`cursor-pointer rounded-lg border px-3 py-2 text-xs text-center transition-colors ${answers[i] === v ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border text-muted-foreground hover:text-foreground"}`}>
                    <input type="radio" name={`q${i}`} value={v} checked={answers[i] === v} onChange={() => setAnswers(answers.map((a, j) => (j === i ? v : a)))} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      {item9 && crisis}
      <Button type="submit" className="w-full" disabled={busy || answers.some((a) => a === null)}>{busy ? "Submitting…" : "Submit"}</Button>
    </form>
  )
}
