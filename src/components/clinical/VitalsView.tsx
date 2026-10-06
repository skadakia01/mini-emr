"use client"

import { useState } from "react"
import { format } from "date-fns"
import TrendChart, { type Series } from "@/components/charts/TrendChart"

export type VitalRow = {
  id: number; recordedAt: string | Date; systolic: number | null; diastolic: number | null; heartRate: number | null
  temperatureC: number | null; weightKg: number | null; heightCm: number | null; spo2: number | null
}

const C1 = "var(--viz-1)"
const C2 = "var(--viz-2)"

function pts(rows: VitalRow[], k: keyof VitalRow) {
  return rows.filter((r) => r[k] != null).map((r) => ({ t: +new Date(r.recordedAt), v: r[k] as number }))
}

/** Small multiples, one unit per chart, plus a table view of every reading. */
export default function VitalsView({ vitals }: { vitals: VitalRow[] }) {
  const [table, setTable] = useState(false)
  const rows = [...vitals].sort((a, b) => +new Date(a.recordedAt) - +new Date(b.recordedAt))
  if (rows.length === 0) {
    return <p className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground">No vitals recorded yet.</p>
  }

  const charts: { title: string; unit: string; series: Series[]; normal?: [number, number]; decimals?: number }[] = [
    { title: "Blood pressure", unit: "mmHg", series: [
      { key: "sys", label: "Systolic", color: C1, points: pts(rows, "systolic") },
      { key: "dia", label: "Diastolic", color: C2, points: pts(rows, "diastolic") },
    ] },
    { title: "Heart rate", unit: "bpm", normal: [60, 100], series: [{ key: "hr", label: "Heart rate", color: C1, points: pts(rows, "heartRate") }] },
    { title: "Weight", unit: "kg", decimals: 1, series: [{ key: "wt", label: "Weight", color: C1, points: pts(rows, "weightKg") }] },
    { title: "Oxygen saturation", unit: "%", normal: [95, 100], series: [{ key: "spo2", label: "SpO₂", color: C1, points: pts(rows, "spo2") }] },
    { title: "Temperature", unit: "°C", decimals: 1, normal: [36.1, 37.2], series: [{ key: "temp", label: "Temperature", color: C1, points: pts(rows, "temperatureC") }] },
  ]
  const visible = charts.filter((c) => c.series.some((s) => s.points.length))
  const cell = (v: number | null, d = 0) => (v == null ? "—" : v.toFixed(d))

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <div className="flex rounded-lg bg-muted p-0.5 text-xs font-medium" role="group" aria-label="View">
          <button onClick={() => setTable(false)} aria-pressed={!table} className={`px-3 py-1 rounded-md ${!table ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}>Charts</button>
          <button onClick={() => setTable(true)} aria-pressed={table} className={`px-3 py-1 rounded-md ${table ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}>Table</button>
        </div>
      </div>
      {table ? (
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>{["Date", "BP (mmHg)", "HR (bpm)", "Temp (°C)", "Weight (kg)", "Height (cm)", "SpO₂ (%)"].map((h) => <th key={h} className="px-3 py-2.5 font-semibold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {[...rows].reverse().map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-foreground">{format(new Date(r.recordedAt), "MMM d, yyyy h:mm a")}</td>
                  <td className="px-3 py-2">{r.systolic != null ? `${r.systolic}/${r.diastolic}` : "—"}</td>
                  <td className="px-3 py-2">{cell(r.heartRate)}</td>
                  <td className="px-3 py-2">{cell(r.temperatureC, 1)}</td>
                  <td className="px-3 py-2">{cell(r.weightKg, 1)}</td>
                  <td className="px-3 py-2">{cell(r.heightCm)}</td>
                  <td className="px-3 py-2">{cell(r.spo2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((c) => <TrendChart key={c.title} {...c} />)}
        </div>
      )}
    </div>
  )
}
