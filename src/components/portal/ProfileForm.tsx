"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/client-fetch"

export default function ProfileForm({ phone: p, address: a }: { phone: string; address: string }) {
  const router = useRouter()
  const [phone, setPhone] = useState(p)
  const [address, setAddress] = useState(a)
  const [busy, setBusy] = useState(false)
  const dirty = phone !== p || address !== a

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await apiFetch("/api/portal/profile", "PATCH", { phone, address })
      toast.success("Contact information saved")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 max-w-md">
      <div className="space-y-1.5">
        <Label htmlFor="pf-phone">Phone</Label>
        <Input id="pf-phone" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pf-address">Address</Label>
        <Input id="pf-address" autoComplete="street-address" maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <Button type="submit" disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</Button>
    </form>
  )
}
