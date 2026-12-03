"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { apiFetch } from "@/lib/client-fetch"

export default function CancelPlanButton({ invoiceId }: { invoiceId: number }) {
  const router = useRouter()
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={async () => {
        if (!confirm("Cancel this payment plan? No further charges will be made.")) return
        try { await apiFetch(`/api/invoices/${invoiceId}/plan`, "DELETE"); toast.success("Plan cancelled"); router.refresh() }
        catch (err) { toast.error((err as Error).message) }
      }}
    >
      Cancel plan
    </Button>
  )
}
