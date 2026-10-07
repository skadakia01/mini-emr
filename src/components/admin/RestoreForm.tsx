"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function RestoreForm() {
  const [file, setFile] = useState<File | null>(null)
  const [confirm, setConfirm] = useState("")
  const [busy, setBusy] = useState(false)

  async function restore(e: React.FormEvent) {
    e.preventDefault()
    if (!file) return
    setBusy(true)
    const body = new FormData()
    body.set("file", file)
    body.set("confirm", confirm)
    try {
      const res = await fetch("/api/backups", { method: "POST", body })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error ?? "Restore failed")
      const total = Object.values(json.data.counts as Record<string, number>).reduce((a, b) => a + b, 0)
      toast.success(`Restored ${total.toLocaleString()} records. Signing you out…`)
      // Sessions may refer to accounts that changed; start fresh.
      setTimeout(async () => {
        await fetch("/api/admin/auth", { method: "DELETE" })
        // Full reload on purpose: every cached page and session reflects the old database.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        location.assign("/admin/login")
      }, 1500)
    } catch (err) {
      toast.error((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={restore} className="flex flex-wrap items-end gap-3">
      <label className="text-sm space-y-1">
        <span className="block font-medium">Backup file (.memr)</span>
        <input type="file" accept=".memr,application/octet-stream" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
      </label>
      <label className="text-sm space-y-1">
        <span className="block font-medium">Type RESTORE to confirm</span>
        <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-40" autoComplete="off" />
      </label>
      <Button type="submit" variant="destructive" disabled={busy || !file || confirm !== "RESTORE"}>{busy ? "Restoring…" : "Restore"}</Button>
    </form>
  )
}
