// Account lockout: after MAX_FAILED wrong passwords (or 2FA codes) in a row, the account is locked
// for LOCK_MINUTES. Complements the per-IP rate limit, which a distributed attack can spread out.
export const MAX_FAILED = 5
export const LOCK_MINUTES = 15
export const LOCKED_MESSAGE = `This account is locked for ${LOCK_MINUTES} minutes after too many failed sign-in attempts. Reset your password or ask the practice to unlock it.`

export const isLocked = (u: { lockedUntil: Date | null } | null, now = new Date()) => !!u?.lockedUntil && u.lockedUntil > now

/** Fields to write after a failed attempt, and whether this attempt locked the account. */
export function afterFailedLogin(failedLogins: number, now = new Date()) {
  if (failedLogins + 1 >= MAX_FAILED) return { data: { failedLogins: 0, lockedUntil: new Date(+now + LOCK_MINUTES * 60_000) }, locked: true }
  return { data: { failedLogins: failedLogins + 1 }, locked: false }
}

export const CLEAR_LOCKOUT = { failedLogins: 0, lockedUntil: null } as const
