"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/client-fetch"

/** Used by both the patient profile and staff account pages; `onChanged` handles post-change session state. */
export default function ChangePasswordForm({ endpoint, onChanged }: { endpoint: string; onChanged?: () => void }) {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [saving, setSaving] = useState(false)
  const mismatch = confirm.length > 0 && next !== confirm

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (next !== confirm) return
    setSaving(true)
    try {
      await apiFetch(endpoint, "POST", { currentPassword: current, newPassword: next })
      toast.success("Password changed")
      setCurrent(""); setNext(""); setConfirm("")
      onChanged?.()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 max-w-sm">
      <div className="space-y-1.5">
        <Label htmlFor="cur-pw">Current password</Label>
        <Input id="cur-pw" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-pw">New password</Label>
        <Input id="new-pw" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm-pw">Confirm new password</Label>
        <Input id="confirm-pw" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch} />
        {mismatch && <p className="text-xs text-destructive">Passwords don&apos;t match.</p>}
      </div>
      <Button type="submit" disabled={saving || mismatch || next.length < 8}>{saving ? "Saving…" : "Change password"}</Button>
    </form>
  )
}
