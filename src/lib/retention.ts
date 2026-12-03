// Data retention. Medical records, documents, invoices and the audit log are NEVER deleted here:
// records must be kept for years (typically 6–10 depending on the state; longer for minors) and the
// HIPAA audit trail for at least 6. This only clears short-lived operational data.
export const RETENTION = {
  rateLimitRows: "expired windows",
  telehealthSignalsHours: 24,
  passwordResetTokensDays: 30,
  revokedProxyLinksDays: 365,
  completedTasksDays: 365 * 2,
  pushSubscriptionsUnusedDays: null, // removed on 404/410 from the push service instead
} as const
