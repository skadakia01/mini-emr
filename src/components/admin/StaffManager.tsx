"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { KeyRound, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiFetch } from "@/lib/client-fetch"
import { ROLE_LABEL, type Role } from "@/config/roles"

type Member = { id: number; name: string; email: string; role: Role; active: boolean; createdAt: string; totpEnabled: boolean; lockedUntil: string | null }

const ROLE_HELP: Record<Role, string> = {
  ADMIN: "Everything, including staff and audit log",
  CLINICIAN: "Patients, prescriptions, clinical notes, refills",
  NURSE: "Patients, scheduling, vitals, labs, clinical notes, video visits; no prescribing",
  FRONT_DESK: "Patients, scheduling and billing; no clinical notes or prescribing",
  BILLER: "Billing, invoices, claims and insurance; read-only demographics",
  MANAGER: "Scheduling, reports, locations and waitlist; billing read-only; no clinical",
  MEDICAL_ASSISTANT: "Rooming, vitals, specimen collection, charting and scheduling; no prescribing or video visits",
  LAB_TECH: "Lab orders queue, specimen collection and result entry; chart read-only",
  CARE_COORDINATOR: "Patients, scheduling, referrals, documents and waitlist; chart read-only",
  COMPLIANCE_OFFICER: "Read-only: charts, billing, reports and the audit log; changes nothing",
}

export default function StaffManager({ staff, meId }: { staff: Member[]; meId: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: "", email: "", role: "CLINICIAN" as Role, password: "" })
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(ok)
      router.refresh()
      return true
    } catch (err) {
      toast.error((err as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const select = "rounded-lg border border-border bg-card px-2 py-1.5 text-sm disabled:opacity-60"

  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Add staff member</Button>
      </div>

      <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">2FA</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {staff.map((m) => {
              const self = m.id === meId
              return (
                <tr key={m.id} className={m.active ? "" : "opacity-60"}>
                  <td className="px-4 py-3 font-medium text-foreground">{m.name}{self && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</td>
                  <td className="px-4 py-3 text-foreground/70">{m.email}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Role for ${m.name}`}
                      className={select}
                      value={m.role}
                      disabled={busy || self}
                      onChange={(e) => run(() => apiFetch(`/api/staff/${m.id}`, "PATCH", { role: e.target.value }), "Role updated")}
                    >
                      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${m.active ? "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300" : "bg-muted text-muted-foreground"}`}>
                      {m.active ? "Active" : "Deactivated"}
                    </span>
                    {m.lockedUntil && new Date(m.lockedUntil) > new Date() && (
                      <span className="ml-2 inline-flex items-center gap-1.5 text-xs">
                        <span className="font-semibold px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300">Locked</span>
                        <button className="text-muted-foreground hover:text-foreground underline" disabled={busy} onClick={() => run(() => apiFetch(`/api/staff/${m.id}`, "PATCH", { unlock: true }), "Account unlocked")}>Unlock</button>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {m.totpEnabled ? (
                      <span className="inline-flex items-center gap-2 text-xs">
                        <span className="font-semibold text-green-700 dark:text-green-300">On</span>
                        {!self && (
                          <button
                            className="text-muted-foreground hover:text-foreground underline"
                            disabled={busy}
                            onClick={() => confirm(`Reset two-factor for ${m.name}? Use this if they lost their phone; they'll set it up again at next sign-in.`) && run(() => apiFetch(`/api/staff/${m.id}`, "PATCH", { reset2fa: true }), "Two-factor reset")}
                          >
                            Reset
                          </button>
                        )}
                      </span>
                    ) : <span className="text-xs text-muted-foreground">Off</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          const pw = prompt(`New temporary password for ${m.name} (8+ characters):`)
                          if (pw) run(() => apiFetch(`/api/staff/${m.id}`, "PATCH", { password: pw }), "Password reset; they've been signed out")
                        }}
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Reset password
                      </Button>
                      {!self && (
                        <Button
                          size="sm"
                          variant={m.active ? "destructive" : "outline"}
                          disabled={busy}
                          onClick={() => {
                            if (m.active && !confirm(`Deactivate ${m.name}? They'll be signed out immediately.`)) return
                            run(() => apiFetch(`/api/staff/${m.id}`, "PATCH", { active: !m.active }), m.active ? "Deactivated" : "Reactivated")
                          }}
                        >
                          {m.active ? "Deactivate" : "Reactivate"}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add staff member</DialogTitle></DialogHeader>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              if (await run(() => apiFetch("/api/staff", "POST", form), "Staff member added")) {
                setOpen(false)
                setForm({ name: "", email: "", role: "CLINICIAN", password: "" })
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="s-name">Full name</Label>
              <Input id="s-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-email">Email</Label>
              <Input id="s-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-role">Role</Label>
              <select id="s-role" className={`${select} w-full py-2`} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
              <p className="text-xs text-muted-foreground">{ROLE_HELP[form.role]}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-pw">Temporary password</Label>
              <Input id="s-pw" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <p className="text-xs text-muted-foreground">Share it securely; they can change it under My account.</p>
            </div>
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Adding…" : "Add staff member"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
