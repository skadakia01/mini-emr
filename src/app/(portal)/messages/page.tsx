import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import ThreadList from "@/components/messages/ThreadList"
import NewThreadButton from "@/components/messages/NewThreadButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Messages" }

export default async function MessagesPage() {
  const patient = await requirePatient()
  const threads = await prisma.messageThread.findMany({
    where: { patientId: patient.id },
    orderBy: { lastMessageAt: "desc" },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true } } },
  })
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-foreground">Messages</h1>
          <p className="text-sm text-muted-foreground">Secure messages with your care team. For emergencies, call 911.</p>
        </div>
        <NewThreadButton endpoint="/api/portal/threads" threadHref="/messages" className="rounded-lg bg-primary px-3 py-2 text-primary-foreground" />
      </div>
      <ThreadList
        hrefBase="/messages"
        empty="No messages yet. Have a question? Start a conversation with your care team."
        threads={threads.map((t) => ({
          id: t.id, subject: t.subject, lastMessageAt: t.lastMessageAt, unread: t.unreadByPatient, preview: t.messages[0]?.body ?? "",
        }))}
      />
    </div>
  )
}
