import { addDays, addMonths, format, isBefore } from "date-fns"
import Link from "next/link"
import { requirePatient } from "@/lib/auth-guard"
import { expandRefills } from "@/lib/schedule-utils"
import RequestRefillButton from "@/components/portal/RequestRefillButton"
import { Pill, ChevronLeft, AlertTriangle, RefreshCw, Package } from "lucide-react"

export const dynamic = "force-dynamic"
export const metadata = { title: "Prescriptions" }

const REFILL_LABEL: Record<string, string> = {
  NONE: "One-time", MONTHLY: "Monthly", QUARTERLY: "Quarterly",
}

const REFILL_COLOR: Record<string, string> = {
  NONE: "bg-muted text-foreground/70",
  MONTHLY: "bg-green-50 dark:bg-green-500/15 text-green-700 dark:text-green-300",
  QUARTERLY: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300",
}

export default async function PrescriptionsPage() {
  const patient = await requirePatient()

  const now = new Date()
  const soonThreshold = addDays(now, 7)
  const threeMonths = addMonths(now, 3)

  const rxMap = new Map<number, { prescription: (typeof patient.prescriptions)[number]; refillDates: Date[] }>()
  const expanded = expandRefills(patient.prescriptions, now, threeMonths)
  for (const { prescription, refillDate } of expanded) {
    if (!rxMap.has(prescription.id)) {
      rxMap.set(prescription.id, { prescription, refillDates: [] })
    }
    rxMap.get(prescription.id)!.refillDates.push(refillDate)
  }

  const rows = Array.from(rxMap.values())

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground/80 mb-5 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center">
            <Pill className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Prescriptions</h1>
            <p className="text-sm text-muted-foreground">Upcoming refills · next 3 months</p>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center shadow-sm">
          <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <Pill className="w-6 h-6 text-muted-foreground/60" />
          </div>
          <p className="text-foreground/70 font-medium">No upcoming refills</p>
          <p className="text-muted-foreground text-sm mt-1">Nothing due in the next 3 months.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map(({ prescription: rx, refillDates }) => {
            const hasSoon = refillDates.some(d => !isBefore(soonThreshold, d))
            return (
              <div
                key={rx.id}
                className={`bg-card rounded-2xl border shadow-sm overflow-hidden ${hasSoon ? "border-amber-200 dark:border-amber-500/30" : "border-border"}`}
              >
                {/* Medication header */}
                <div className={`px-5 py-4 flex items-center gap-4 ${hasSoon ? "bg-amber-50 dark:bg-amber-500/15" : "bg-muted"} border-b ${hasSoon ? "border-amber-100 dark:border-amber-500/30" : "border-border"}`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${hasSoon ? "bg-amber-100 dark:bg-amber-500/20" : "bg-card border border-border"}`}>
                    <Pill className={`w-5 h-5 ${hasSoon ? "text-amber-600" : "text-muted-foreground"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-foreground">{rx.medicationName}</p>
                      <span className="text-sm text-muted-foreground">{rx.dosage}</span>
                      {hasSoon && (
                        <span className="inline-flex items-center gap-1 text-xs bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold px-2 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" />
                          Due Soon
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Package className="w-3.5 h-3.5 text-muted-foreground" />
                        Qty: {rx.quantity}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
                        {REFILL_LABEL[rx.refillSchedule]}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${REFILL_COLOR[rx.refillSchedule]}`}>
                      {REFILL_LABEL[rx.refillSchedule]}
                    </span>
                    {(() => {
                      const req = rx.refillRequests[0]
                      if (req?.status === "PENDING") return <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Refill requested · pending review</span>
                      return (
                        <>
                          {req?.status === "APPROVED" && <span className="text-xs font-medium text-green-700 dark:text-green-300">Last request approved</span>}
                          {req?.status === "DENIED" && <span className="text-xs font-medium text-red-700 dark:text-red-300">Last request denied: call the office</span>}
                          <RequestRefillButton prescriptionId={rx.id} name={`${rx.medicationName} ${rx.dosage}`} />
                        </>
                      )
                    })()}
                  </div>
                </div>

                {/* Refill dates */}
                <div className="px-5 py-4">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Upcoming Refill Dates</p>
                  <div className="flex flex-wrap gap-2">
                    {refillDates.map((d) => {
                      const soon = !isBefore(soonThreshold, d)
                      return (
                        <div
                          key={d.getTime()}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium ${
                            soon
                              ? "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                              : "bg-muted text-foreground/80 border border-border"
                          }`}
                        >
                          {soon && <AlertTriangle className="w-3.5 h-3.5" />}
                          {format(d, "MMM d, yyyy")}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
