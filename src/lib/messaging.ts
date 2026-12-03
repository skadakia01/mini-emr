import { prisma } from "@/lib/prisma"
import { sendEmail } from "@/lib/email"
import { sendPush, staffIdsWith } from "@/lib/push"

/** Adds a message, bumps the thread and flags it unread for the other side. */
export async function postMessage(threadId: number, from: { staffId: number } | "PATIENT", body: string) {
  const isStaff = from !== "PATIENT"
  const [message, thread] = await prisma.$transaction([
    prisma.message.create({
      data: { threadId, body, sender: isStaff ? "STAFF" : "PATIENT", staffId: isStaff ? from.staffId : null },
    }),
    prisma.messageThread.update({
      where: { id: threadId },
      data: { lastMessageAt: new Date(), unreadByStaff: !isStaff, unreadByPatient: isStaff },
      include: { patient: { select: { email: true, firstName: true } } },
    }),
  ])
  if (isStaff) {
    await sendPush({ patientId: thread.patientId }, { title: "New message", body: "Your care team sent you a secure message.", url: `/messages/${threadId}`, tag: `thread-${threadId}` })
    // Email says *that* there's a message, never what it says: email isn't a secure channel for PHI.
    const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000"
    await sendEmail(
      thread.patient.email,
      "You have a new message from your care team",
      `Hi ${thread.patient.firstName},\n\nYou have a new secure message. Sign in to read it:\n${base}/messages/${threadId}`,
    )
  }
  if (!isStaff) {
    await sendPush({ staffIds: await staffIdsWith(["ADMIN", "CLINICIAN", "NURSE", "FRONT_DESK"]) }, {
      title: "New patient message", body: "A patient sent a message.", url: `/admin/inbox/${threadId}`, tag: `thread-${threadId}`,
    })
  }
  return message
}
