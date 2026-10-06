"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, Loader2 } from "lucide-react"
import { toast } from "sonner"

function urlBase64ToUint8Array(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on"

/** Opt-in for this device. iOS only allows push for apps installed to the Home Screen (16.4+). */
export default function PushToggle() {
  const [state, setState] = useState<State>("loading")
  const [busy, setBusy] = useState(false)
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
      const standalone = window.matchMedia("(display-mode: standalone)").matches
      if (!key || !("serviceWorker" in navigator) || !("PushManager" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported")
      if (Notification.permission === "denied") return setState("denied")
      const reg = await navigator.serviceWorker.getRegistration()
      setState((await reg?.pushManager.getSubscription()) ? "on" : "off")
    })()
  }, [key])

  async function enable() {
    setBusy(true)
    try {
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }))
      await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key!) })
      const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) })
      if (!res.ok) throw new Error("Couldn't save the subscription")
      setState("on")
      toast.success("Notifications on for this device")
    } catch (err) {
      setState(Notification.permission === "denied" ? "denied" : "off")
      toast.error((err as Error).message || "Couldn't enable notifications")
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    if (sub) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) })
      await sub.unsubscribe()
    }
    setState("off")
    setBusy(false)
  }

  const note: Partial<Record<State, string>> = {
    unsupported: "This browser doesn't support push notifications.",
    "ios-install": "On iPhone and iPad, add this app to your Home Screen first (Share → Add to Home Screen), then turn notifications on from there.",
    denied: "Notifications are blocked. Allow them in your browser's site settings, then reload.",
  }
  if (state === "loading") return <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
  if (note[state]) return <p className="text-sm text-muted-foreground">{note[state]}</p>

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        onClick={state === "on" ? disable : enable}
        disabled={busy}
        aria-pressed={state === "on"}
        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${state === "on" ? "border border-border bg-card text-foreground hover:bg-muted" : "bg-primary text-primary-foreground hover:opacity-90"}`}
      >
        {state === "on" ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
        {state === "on" ? "Turn off on this device" : "Turn on notifications"}
      </button>
      <p className="text-xs text-muted-foreground">Notifications never include health details, just a prompt to open the app.</p>
    </div>
  )
}
