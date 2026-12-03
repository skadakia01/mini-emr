"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"

export default function CheckInForm({ appointmentId, occurrenceAt, hasInsurance, copay, canPayOnline, blocked, labels }: {
  appointmentId: number; occurrenceAt: string; hasInsurance: boolean; copay: string | null; canPayOnline: boolean; blocked: boolean
  labels: { detailsOk: string; insuranceOk: string; submit: string; payNow: string; done: string }
}) {
  const router = useRouter()
  const [details, setDetails] = useState(false)
  const [insurance, setInsurance] = useState(false)
  const [payNow, setPayNow] = useState(canPayOnline && !!copay)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    try {
      const { data } = await apiFetch<{ data: { copayInvoiceId?: number | null } }>("/api/portal/check-in", "POST", { appointmentId, occurrenceAt, detailsConfirmed: details, insuranceConfirmed: insurance })
      toast.success(labels.done)
      if (payNow && data.copayInvoiceId) {
        const { data: checkout } = await apiFetch<{ data: { url: string } }>(`/api/portal/invoices/${data.copayInvoiceId}/checkout`, "POST")
        window.location.assign(checkout.url) // Stripe-hosted page
        return
      }
      router.push("/appointments?checkedin=1")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 w-4 h-4" checked={details} onChange={(e) => setDetails(e.target.checked)} /> {labels.detailsOk}</label>
      {hasInsurance && <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 w-4 h-4" checked={insurance} onChange={(e) => setInsurance(e.target.checked)} /> {labels.insuranceOk}</label>}
      {copay && canPayOnline && <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 w-4 h-4" checked={payNow} onChange={(e) => setPayNow(e.target.checked)} /> {labels.payNow} ({copay})</label>}
      <Button onClick={submit} disabled={busy || blocked || !details} className="w-full sm:w-auto">{labels.submit}</Button>
    </div>
  )
}
