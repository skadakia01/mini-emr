"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Upload } from "lucide-react"
import { CATEGORIES, CATEGORY_LABEL, MAX_UPLOAD_BYTES, type Category } from "@/lib/documents"

export default function DocumentUpload({ endpoint, defaultCategory = "OTHER" }: { endpoint: string; defaultCategory?: Category }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [category, setCategory] = useState<Category>(defaultCategory)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)

  async function upload(file: File) {
    if (file.size > MAX_UPLOAD_BYTES) return toast.error("Files must be 4 MB or smaller")
    setBusy(true)
    const body = new FormData()
    body.set("file", file)
    body.set("category", category)
    try {
      const res = await fetch(endpoint, { method: "POST", body })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error ?? "Upload failed")
      toast.success(`Uploaded ${file.name}`)
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) upload(f) }}
      className={`flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed p-4 transition-colors ${drag ? "border-primary bg-primary/5" : "border-border bg-card"}`}
    >
      <Upload className="w-5 h-5 text-muted-foreground" />
      <p className="text-sm text-muted-foreground flex-1 min-w-48">Drop a PDF or image here, or choose a file (max 4 MB).</p>
      <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Category)} className="rounded-lg border border-border bg-card px-2 py-1.5 text-sm">
        {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
      </select>
      <input ref={input} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="sr-only" id={`up-${endpoint}`} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f) }} />
      <label htmlFor={`up-${endpoint}`} className={`cursor-pointer rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground ${busy ? "opacity-60 pointer-events-none" : ""}`}>
        {busy ? "Uploading…" : "Choose file"}
      </label>
    </div>
  )
}
