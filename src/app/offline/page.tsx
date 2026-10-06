import { WifiOff } from "lucide-react"
import ReloadButton from "./ReloadButton"

export const metadata = { title: "Offline" }

// Precached by the service worker; must stay static (no session, no data).
export default function OfflinePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
        <WifiOff className="w-6 h-6 text-muted-foreground" />
      </div>
      <h1 className="text-xl font-semibold text-foreground">You&apos;re offline</h1>
      <p className="text-sm text-muted-foreground max-w-xs">
        For your privacy, health information isn&apos;t stored on this device. Reconnect to continue.
      </p>
      <ReloadButton />
    </main>
  )
}
