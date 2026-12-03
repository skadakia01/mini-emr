"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"

const KEY = "emr:last-activity"
const WARN_MS = 60_000

/**
 * Signs the user out after `minutes` without activity in ANY tab (shared through localStorage),
 * with a one-minute warning. Video visits count as activity. Protects PHI on shared workstations.
 * ponytail: client-side only; the server still honours the 8h session limit if the page is closed.
 */
export default function IdleGuard({ minutes, kind }: { minutes: number; kind: "staff" | "patient" }) {
  const pathname = usePathname()
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const lastWrite = useRef(0)
  const inCall = pathname.includes("/visit/")

  useEffect(() => {
    const limit = minutes * 60_000
    const mark = () => {
      const now = Date.now()
      if (now - lastWrite.current < 5000) return
      lastWrite.current = now
      localStorage.setItem(KEY, String(now))
    }
    const events = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"] as const
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }))
    localStorage.setItem(KEY, String(Date.now()))

    const timer = setInterval(async () => {
      if (inCall) return localStorage.setItem(KEY, String(Date.now()))
      const idle = Date.now() - Number(localStorage.getItem(KEY) ?? Date.now())
      if (idle >= limit) {
        clearInterval(timer)
        if (kind === "staff") {
          await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {})
          // Full load on purpose: drops every cached page that may hold PHI.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = "/admin/login?idle=1"
        } else {
          await signOut({ callbackUrl: "/login?idle=1" })
        }
      } else if (idle >= limit - WARN_MS) {
        setSecondsLeft(Math.ceil((limit - idle) / 1000))
      } else {
        setSecondsLeft(null)
      }
    }, 1000)
    return () => {
      clearInterval(timer)
      events.forEach((e) => window.removeEventListener(e, mark))
    }
  }, [minutes, kind, inCall])

  if (secondsLeft === null) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" aria-describedby="idle-desc">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl">
        <h2 id="idle-title" className="text-lg font-semibold text-foreground">Still there?</h2>
        <p id="idle-desc" className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          For privacy you&apos;ll be signed out in <strong className="text-foreground">{secondsLeft}</strong> seconds.
        </p>
        <button
          autoFocus
          onClick={() => {
            localStorage.setItem(KEY, String(Date.now()))
            setSecondsLeft(null)
          }}
          className="mt-5 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Stay signed in
        </button>
      </div>
    </div>
  )
}
