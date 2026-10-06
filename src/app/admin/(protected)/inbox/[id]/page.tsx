import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { parseId } from "@/lib/api"
import Conversation from "@/components/messages/Conversation"
import ReplyBox from "@/components/messages/ReplyBox"

export const dynamic = "force-dynamic"
export const metadata = { title: "Conversation" }

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffPage("message:read")
  const id = parseId((await params).id)
  if (!id) notFound()
  const thread = await prisma.messageThread.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true } },
      messages: { orderBy: { createdAt: "asc" }, include: { staff: { select: { name: true } } } },
    },
  })
  if (!thread) notFound()
  if (thread.unreadByStaff) await prisma.messageThread.update({ where: { id }, data: { unreadByStaff: false } })
  const name = `${thread.patient.firstName} ${thread.patient.lastName}`

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/inbox" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="w-4 h-4" /> Inbox
      </Link>
      <div>
        <h1 className="text-xl font-bold text-foreground">{thread.subject}</h1>
        <p className="text-sm text-muted-foreground">
          with <Link href={`/admin/patients/${thread.patient.id}`} className="font-medium text-foreground hover:underline">{name}</Link>
        </p>
      </div>
      <div className="bg-card border border-border rounded-xl p-4 sm:p-6">
        <Conversation messages={thread.messages} me="STAFF" patientName={name} />
      </div>
      {can(staff.role, "message:write") && <ReplyBox endpoint={`/api/threads/${id}/messages`} placeholder={`Reply to ${thread.patient.firstName}… (⌘↵ to send)`} />}
    </div>
  )
}
