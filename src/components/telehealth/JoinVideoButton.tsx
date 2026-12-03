import Link from "next/link"
import { Video } from "lucide-react"
import { canJoinNow, roomId } from "@/lib/telehealth"

/** "Join" while the visit is open; otherwise a quiet "Video visit" tag. Server-rendered (uses the request time). */
export default function JoinVideoButton({
  appointmentId, occurrenceAt, durationMinutes, base, now,
}: { appointmentId: number; occurrenceAt: Date; durationMinutes: number; base: "/visit" | "/admin/visit"; now: Date }) {
  if (canJoinNow(occurrenceAt, durationMinutes, now)) {
    return (
      <Link
        href={`${base}/${roomId(appointmentId, occurrenceAt)}`}
        className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800"
      >
        <Video className="w-3.5 h-3.5" /> Join
      </Link>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-violet-500/15 px-2.5 py-1 text-xs font-medium text-violet-700 dark:text-violet-300">
      <Video className="w-3 h-3" /> Video visit
    </span>
  )
}
