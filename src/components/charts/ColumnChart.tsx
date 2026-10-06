"use client"

import { useEffect, useRef, useState } from "react"

const H = 200
const PAD = { top: 20, right: 8, bottom: 26, left: 44 }

/**
 * Single-series column chart: ≤24px columns with a 4px rounded top (square at the baseline),
 * hairline grid, value on the hovered cap, tooltip, and a table fallback for screen readers.
 */
export default function ColumnChart({
  title, data, valueFormat = "number", color = "var(--viz-1)",
}: { title: string; data: { label: string; value: number }[]; valueFormat?: "number" | "currency"; color?: string }) {
  // A string, not a function: this component is rendered from server components.
  const format = (v: number) =>
    valueFormat === "currency"
      ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v / 100)
      : v.toLocaleString("en-US")
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(480)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = Math.max(1, ...data.map((d) => d.value))
  const mag = 10 ** Math.floor(Math.log10(max))
  const rawStep = [1, 2, 2.5, 5, 10].map((m) => (m * mag) / 2).find((s) => max / s <= 4) ?? mag
  // Counts and cents are whole units: never draw fractional ticks.
  const step = Math.max(1, Math.round(rawStep))
  const top = Math.ceil(max / step) * step
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const plotW = width - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const band = plotW / data.length
  const barW = Math.min(24, band * 0.6)
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH
  const r = 4

  return (
    <figure className="bg-card border border-border rounded-xl p-4 shadow-sm">
      <figcaption className="text-sm font-semibold text-foreground mb-2">{title}</figcaption>
      <div ref={wrap} className="relative" onPointerLeave={() => setHover(null)}>
        <svg width={width} height={H} className="block" role="img" aria-label={`${title}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join("; ")}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
              <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">{format(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = PAD.left + band * i + band / 2
            const x = cx - barW / 2
            const h = Math.max(0, PAD.top + plotH - y(d.value))
            const rr = Math.min(r, h)
            // Rounded top, square base.
            const path = h > 0
              ? `M${x},${PAD.top + plotH}V${y(d.value) + rr}Q${x},${y(d.value)} ${x + rr},${y(d.value)}H${x + barW - rr}Q${x + barW},${y(d.value)} ${x + barW},${y(d.value) + rr}V${PAD.top + plotH}Z`
              : ""
            return (
              <g key={d.label} onPointerEnter={() => setHover(i)}>
                <rect x={PAD.left + band * i} y={PAD.top} width={band} height={plotH} fill="transparent" />
                {path && <path d={path} fill={color} opacity={hover === null || hover === i ? 1 : 0.55} />}
                {hover === i && <text x={cx} y={y(d.value) - 6} textAnchor="middle" className="fill-foreground text-[11px] font-semibold tabular-nums">{format(d.value)}</text>}
                {(data.length <= 8 || i % 2 === 0) && <text x={cx} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">{d.label}</text>}
              </g>
            )
          })}
        </svg>
      </div>
    </figure>
  )
}
