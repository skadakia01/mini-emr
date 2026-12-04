import { prisma } from "@/lib/prisma"
import { sendPush, staffIdsWith } from "@/lib/push"
import { notifyPatient } from "@/lib/notify"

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
    // Email/SMS say *that* there's a message, never what it says: neither is a secure channel for PHI.
    const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000"
    await notifyPatient(thread.patientId, {
      push: { title: "New message", body: "Your care team sent you a secure message.", url: `/messages/${threadId}`, tag: `thread-${threadId}` },
      email: { subject: "You have a new message from your care team", text: `Hi ${thread.patient.firstName},\n\nYou have a new secure message. Sign in to read it:\n${base}/messages/${threadId}` },
      sms: "You have a new secure message from your care team.",
    })
  }
  if (!isStaff) {
    await sendPush({ staffIds: await staffIdsWith(["ADMIN", "CLINICIAN", "NURSE", "FRONT_DESK", "CARE_COORDINATOR"]) }, {
      title: "New patient message", body: "A patient sent a message.", url: `/admin/inbox/${threadId}`, tag: `thread-${threadId}`,
    })
  }
  return message
}
