"use client"

import { useEffect, useRef, useState } from "react"
import { format } from "date-fns"

export type Series = { key: string; label: string; color: string; points: { t: number; v: number }[] }

const H = 168
const PAD = { top: 12, right: 44, bottom: 22, left: 36 }

function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || Math.abs(max) || 1
  const raw = span / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return ticks
}

/**
 * Single-axis time-series chart (one unit per chart). 2px lines, 8px points with a surface ring,
 * hairline grid, optional normal-range band, end-value labels, crosshair + tooltip on hover/focus.
 */
export default function TrendChart({
  title, unit, series, normal, decimals = 0,
}: { title: string; unit: string; series: Series[]; normal?: [number, number]; decimals?: number }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const all = series.flatMap((s) => s.points)
  const times = [...new Set(all.map((p) => p.t))].sort((a, b) => a - b)
  const values = all.map((p) => p.v).concat(normal ?? [])
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const [y0, y1] = [ticks[0], ticks[ticks.length - 1]]
  const [t0, t1] = [times[0], times[times.length - 1]]
  const plotW = width - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const x = (t: number) => PAD.left + (t1 === t0 ? plotW / 2 : ((t - t0) / (t1 - t0)) * plotW)
  const y = (v: number) => PAD.top + plotH - ((v - y0) / (y1 - y0 || 1)) * plotH
  const fmt = (v: number) => v.toFixed(decimals)

  function nearest(px: number) {
    let best = 0
    times.forEach((t, i) => { if (Math.abs(x(t) - px) < Math.abs(x(times[best]) - px)) best = i })
    return best
  }

  const hoverT = hover === null ? null : times[hover]
  const latest = series.map((s) => ({ s, p: s.points[s.points.length - 1] })).filter((l) => l.p)

  return (
    <figure className="bg-card border border-border rounded-xl p-4 shadow-sm">
      <figcaption className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <span className="text-xs text-muted-foreground">{unit}</span>
        {series.length > 1 && (
          <span className="ml-auto flex gap-3 text-xs text-muted-foreground" aria-label="Legend">
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} /> {s.label}
              </span>
            ))}
          </span>
        )}
      </figcaption>
      <div
        ref={wrap}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        tabIndex={0}
        role="img"
        aria-label={`${title} trend, ${times.length} readings. Latest: ${latest.map((l) => `${l.s.label} ${fmt(l.p.v)} ${unit}`).join(", ")}. Use arrow keys to step through readings.`}
        onPointerMove={(e) => setHover(nearest(e.clientX - e.currentTarget.getBoundingClientRect().left))}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setHover((h) => Math.min((h ?? -1) + 1, times.length - 1))
          if (e.key === "ArrowLeft") setHover((h) => Math.max((h ?? times.length) - 1, 0))
        }}
      >
        <svg width={width} height={H} className="block overflow-visible">
          {normal && (
            <rect x={PAD.left} width={plotW} y={y(normal[1])} height={Math.max(0, y(normal[0]) - y(normal[1]))} className="fill-foreground/[0.05]" />
          )}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
              <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">{fmt(t)}</text>
            </g>
          ))}
          <text x={PAD.left} y={H - 4} className="fill-muted-foreground text-[10px]">{format(t0, "MMM d")}</text>
          {t1 !== t0 && <text x={PAD.left + plotW} y={H - 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{format(t1, "MMM d")}</text>}
          {hoverT !== null && <line x1={x(hoverT)} x2={x(hoverT)} y1={PAD.top} y2={PAD.top + plotH} className="stroke-muted-foreground/50" strokeWidth={1} />}
          {series.map((s) => (
            <g key={s.key}>
              {s.points.length > 1 && (
                <path
                  d={s.points.map((p, i) => `${i ? "L" : "M"}${x(p.t)},${y(p.v)}`).join("")}
                  fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
                />
              )}
              {s.points.map((p) => (
                <circle key={p.t} cx={x(p.t)} cy={y(p.v)} r={p.t === hoverT ? 5 : 4} fill={s.color} className="stroke-card" strokeWidth={2} />
              ))}
            </g>
          ))}
          {latest.map(({ s, p }) => (
            <text key={s.key} x={x(p.t) + 8} y={y(p.v)} dy="0.32em" className="fill-foreground text-[11px] font-semibold tabular-nums">{fmt(p.v)}</text>
          ))}
        </svg>
        {hoverT !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg"
            style={{ left: Math.min(x(hoverT) + 10, width - 150) }}
          >
            <p className="font-medium text-foreground mb-1">{format(hoverT, "MMM d, yyyy h:mm a")}</p>
            {series.map((s) => {
              const p = s.points.find((q) => q.t === hoverT)
              return p ? (
                <p key={s.key} className="flex items-center gap-2 text-foreground">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                  {s.label} <span className="ml-auto font-semibold tabular-nums">{fmt(p.v)} {unit}</span>
                </p>
              ) : null
            })}
          </div>
        )}
      </div>
      {normal && <p className="mt-1 text-[11px] text-muted-foreground">Shaded band: typical adult range {fmt(normal[0])}–{fmt(normal[1])} {unit}</p>}
    </figure>
  )
}
