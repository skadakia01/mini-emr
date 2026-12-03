import { prisma } from "@/lib/prisma"
import { sendEmail } from "@/lib/email"
import { RESET_TOKEN_TTL_MS, hashPassword, hashResetToken, newResetToken } from "@/lib/passwords"

/** Creates a single-use token and emails the reset link. Older unused tokens are revoked. */
export async function issuePasswordReset(patient: { id: number; email: string; firstName: string }) {
  const { token, tokenHash } = newResetToken()
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { patientId: patient.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: { tokenHash, patientId: patient.id, expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    }),
  ])
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000"
  await sendEmail(
    patient.email,
    "Reset your Mini EMR password",
    `Hi ${patient.firstName},\n\nUse this link to set a new password (valid for 1 hour):\n${base}/reset-password?token=${token}\n\nIf you didn't ask for this, you can ignore this email.`,
  )
}

/** Returns the patient id on success, null if the token is unknown, used, or expired. */
export async function consumePasswordReset(token: string, newPassword: string) {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(token) } })
  if (!row || row.usedAt || row.expiresAt < new Date()) return null
  const password = await hashPassword(newPassword)
  // usedAt guard in the where clause makes double-submits a no-op.
  const used = await prisma.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } })
  if (used.count === 0) return null
  await prisma.patient.update({ where: { id: row.patientId }, data: { password, passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null } })
  return row.patientId
}
