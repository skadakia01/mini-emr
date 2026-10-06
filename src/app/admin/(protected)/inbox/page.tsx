import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import ThreadList from "@/components/messages/ThreadList"
import Pagination, { pageParam } from "@/components/shared/Pagination"

export const dynamic = "force-dynamic"
export const metadata = { title: "Inbox" }

const PAGE = 30

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  await requireStaffPage("message:read")
  const { filter, page: raw } = await searchParams
  const page = pageParam(raw)
  const where = filter === "unread" ? { unreadByStaff: true } : {}
  const [threads, total] = await Promise.all([
    prisma.messageThread.findMany({
      where,
      orderBy: [{ unreadByStaff: "desc" }, { lastMessageAt: "desc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        patient: { select: { firstName: true, lastName: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true } },
      },
    }),
    prisma.messageThread.count({ where }),
  ])
  const tab = (on: boolean) => `px-3 py-1.5 rounded-lg text-sm font-medium ${on ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-foreground mr-auto">Inbox</h1>
        <div className="flex rounded-xl bg-muted p-1">
          <Link href="/admin/inbox" className={tab(filter !== "unread")}>All</Link>
          <Link href="/admin/inbox?filter=unread" className={tab(filter === "unread")}>Unread</Link>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">To start a conversation, open a patient and choose <strong>Message</strong>.</p>
      <ThreadList
        hrefBase="/admin/inbox"
        empty={filter === "unread" ? "You're all caught up." : "No conversations yet."}
        threads={threads.map((t) => ({
          id: t.id, subject: t.subject, lastMessageAt: t.lastMessageAt, unread: t.unreadByStaff,
          who: `${t.patient.firstName} ${t.patient.lastName}`, preview: t.messages[0]?.body ?? "",
        }))}
      />
      <Pagination page={page} pageSize={PAGE} total={total} basePath="/admin/inbox" params={{ filter }} />
    </div>
  )
}
