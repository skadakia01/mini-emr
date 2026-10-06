"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { apiFetch } from "@/lib/client-fetch"
import { STATUS_LABEL } from "@/components/shared/StatusBadge"
import type { OccurrenceStatus } from "@/lib/schedule-utils"

export default function OccurrenceStatusSelect({
  appointmentId, occurrenceAt, status, disabled,
}: { appointmentId: number; occurrenceAt: string; status: OccurrenceStatus; disabled?: boolean }) {
  const router = useRouter()
  const [value, setValue] = useState(status)
  const [saving, setSaving] = useState(false)

  async function change(next: OccurrenceStatus) {
    const prev = value
    setValue(next) // optimistic
    setSaving(true)
    try {
      await apiFetch(`/api/appointments/${appointmentId}/occurrences`, "PUT", { occurrenceAt, status: next })
      toast.success(`Marked ${STATUS_LABEL[next].toLowerCase()}`)
      router.refresh()
    } catch (err) {
      setValue(prev)
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <select
      aria-label="Visit status"
      value={value}
      disabled={disabled || saving}
      onChange={(e) => change(e.target.value as OccurrenceStatus)}
      className="text-xs font-medium rounded-lg border border-border bg-card px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
    >
      {(Object.keys(STATUS_LABEL) as OccurrenceStatus[]).map((s) => (
        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
      ))}
    </select>
  )
}
