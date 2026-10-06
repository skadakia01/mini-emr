import { format, isToday } from "date-fns"

export type ConvoMessage = { id: number; sender: "PATIENT" | "STAFF"; body: string; createdAt: Date; staff: { name: string } | null }

/** Chat-style transcript. `me` decides which side is right-aligned. */
export default function Conversation({ messages, me, patientName }: { messages: ConvoMessage[]; me: "PATIENT" | "STAFF"; patientName: string }) {
  return (
    <ol className="space-y-4" aria-label="Messages">
      {messages.map((m) => {
        const mine = m.sender === me
        const who = m.sender === "STAFF" ? (m.staff?.name ?? "Care team") : patientName
        return (
          <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
            <p className="text-[11px] text-muted-foreground mb-1 px-1">
              {who} · {format(m.createdAt, isToday(m.createdAt) ? "h:mm a" : "MMM d, h:mm a")}
            </p>
            <div
              className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${
                mine ? "bg-primary text-primary-foreground rounded-br-md" : "bg-muted text-foreground rounded-bl-md"
              }`}
            >
              {m.body}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
