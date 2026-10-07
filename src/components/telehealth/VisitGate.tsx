import Link from "next/link"
import { format } from "date-fns"
import { ChevronLeft, Video } from "lucide-react"
import { telehealthAccess } from "@/lib/telehealth-access"
import { iceServers, joinWindow, parseRoom } from "@/lib/telehealth"
import VideoVisit from "./VideoVisit"

/** Server wrapper shared by the patient and staff visit pages: checks access, then renders the call. */
export default async function VisitGate({ room, backHref }: { room: string; backHref: string }) {
  const access = await telehealthAccess(room)
  const back = (
    <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ChevronLeft className="w-4 h-4" /> Back
    </Link>
  )
  if ("error" in access) {
    const parsed = parseRoom(room)
    return (
      <div className="max-w-xl mx-auto px-4 py-12 space-y-4 text-center">
        {back}
        <Video className="mx-auto h-10 w-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold text-foreground">{access.error}</h1>
        {access.status === 425 && parsed && (
          <p className="text-sm text-muted-foreground">You can join from {format(joinWindow(parsed.occurrenceAt, 0).opens, "h:mm a 'on' EEE, MMM d")}.</p>
        )}
      </div>
    )
  }
  const { appt, occurrenceAt, role } = access
  const other = role === "STAFF" ? `${appt.patient.firstName} ${appt.patient.lastName}` : appt.providerName
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      {back}
      <div>
        <h1 className="text-xl font-bold text-foreground">Video visit with {other}</h1>
        <p className="text-sm text-muted-foreground">{format(occurrenceAt, "EEEE, MMMM d 'at' h:mm a")} · {appt.durationMinutes} min</p>
      </div>
      <VideoVisit room={room} role={role} iceServers={iceServers(room)} otherName={other} />
    </div>
  )
}
