"use client"

import { useEffect, useState } from "react"
import { Download, Share } from "lucide-react"

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/**
 * Chrome/Edge/Android: uses the native install prompt. iOS Safari has no prompt API, so we show
 * the Share → Add to Home Screen hint. Hidden once installed (standalone display mode).
 */
export default function InstallAppButton({ className = "" }: { className?: string }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null)
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden")
  const [showIosHint, setShowIosHint] = useState(false)

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as PromptEvent)
      setMode("prompt")
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time platform detection after mount
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setMode("ios")
    return () => window.removeEventListener("beforeinstallprompt", onPrompt)
  }, [])

  if (mode === "hidden") return null

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={async () => {
          if (mode === "ios") return setShowIosHint((v) => !v)
          await prompt?.prompt()
          if ((await prompt?.userChoice)?.outcome === "accepted") setMode("hidden")
        }}
        className={`inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 h-11 text-sm font-semibold text-foreground hover:bg-muted transition-colors ${className}`}
      >
        <Download className="w-4 h-4" /> Install app
      </button>
      {showIosHint && (
        <p role="status" className="absolute z-10 mt-2 w-64 rounded-xl border border-border bg-card p-3 text-xs text-foreground shadow-lg">
          Tap <Share className="inline w-3.5 h-3.5 -mt-0.5" /> <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
        </p>
      )}
    </div>
  )
}
