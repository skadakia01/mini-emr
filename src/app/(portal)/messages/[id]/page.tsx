import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePatient } from "@/lib/auth-guard"
import { parseId } from "@/lib/api"
import Conversation from "@/components/messages/Conversation"
import ReplyBox from "@/components/messages/ReplyBox"

export const dynamic = "force-dynamic"
export const metadata = { title: "Conversation" }

export default async function PatientThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const patient = await requirePatient()
  const id = parseId((await params).id)
  // Scoped by patientId: another patient's thread id is a 404, not a leak.
  const thread = id
    ? await prisma.messageThread.findFirst({
        where: { id, patientId: patient.id },
        include: { messages: { orderBy: { createdAt: "asc" }, include: { staff: { select: { name: true } } } } },
      })
    : null
  if (!thread) notFound()
  if (thread.unreadByPatient) await prisma.messageThread.update({ where: { id: thread.id }, data: { unreadByPatient: false } })

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <Link href="/messages" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="w-4 h-4" /> Messages
      </Link>
      <h1 className="text-xl font-bold text-foreground">{thread.subject}</h1>
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
        <Conversation messages={thread.messages} me="PATIENT" patientName={`${patient.firstName} ${patient.lastName}`} />
      </div>
      <ReplyBox endpoint={`/api/portal/threads/${thread.id}/messages`} />
    </div>
  )
}
