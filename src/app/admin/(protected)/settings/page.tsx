import { requireStaffPage } from "@/lib/staff-session"
import { getSettings } from "@/lib/settings"
import { prisma } from "@/lib/prisma"
import SettingsForm from "@/components/admin/SettingsForm"
import { stripeEnabled } from "@/lib/stripe"
import { smsEnabled } from "@/lib/notify"
import { ssoEnabled } from "@/lib/oidc"
import { s3Enabled } from "@/lib/storage"

export const dynamic = "force-dynamic"
export const metadata = { title: "Settings" }

export default async function SettingsPage() {
  await requireStaffPage("settings:manage")
  const settings = await getSettings()
  const hasLogo = !!(await prisma.practiceSettings.findUnique({ where: { id: 1 }, select: { logoMime: true } }))?.logoMime
  const integrations = [
    ["Stripe card payments", stripeEnabled() && !!process.env.STRIPE_WEBHOOK_SECRET, "STRIPE_SECRET_KEY + STRIPE_WEBHOOK_SECRET"],
    ["Clearinghouse submission", !!process.env.CLEARINGHOUSE_URL, "CLEARINGHOUSE_URL + CLEARINGHOUSE_API_KEY (otherwise download 837 files)"],
    ["Email (Resend)", !!process.env.RESEND_API_KEY, "RESEND_API_KEY"],
    ["Push notifications", !!process.env.VAPID_PRIVATE_KEY, "VAPID keys"],
    ["Video relay (TURN)", !!(process.env.TURN_URLS || process.env.TURN_URL), "TURN_URLS + TURN_SECRET"],
    ["Encryption key (2FA, backups)", (process.env.ENCRYPTION_KEY?.length ?? 0) >= 32, "ENCRYPTION_KEY"],
    ["Text messages (Twilio)", smsEnabled(), "TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM (or TWILIO_MESSAGING_SERVICE_SID)"],
    ["Staff single sign-on (OIDC)", ssoEnabled(), "OIDC_ISSUER + OIDC_CLIENT_ID + OIDC_CLIENT_SECRET"],
    ["Object storage for documents (S3/R2)", s3Enabled(), "S3_BUCKET + S3_ACCESS_KEY_ID + S3_SECRET_ACCESS_KEY (+ S3_ENDPOINT, S3_REGION)"],
    ["Virus scanning (ClamAV)", !!process.env.CLAMAV_HOST, "CLAMAV_HOST (+ CLAMAV_PORT)"],
    ["Error tracking (Sentry)", !!process.env.SENTRY_DSN, "SENTRY_DSN"],
    ["Shared rate limit (Redis)", !!process.env.UPSTASH_REDIS_REST_URL, "UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (otherwise Postgres, also shared)"],
  ] as const
  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Practice settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Shown on statements and used on insurance claims.</p>
      </div>
      <SettingsForm settings={JSON.parse(JSON.stringify(settings))} hasLogo={hasLogo} />
      <section className="bg-card border border-border rounded-xl shadow-sm">
        <h2 className="px-5 py-4 border-b border-border text-sm font-semibold">Integrations</h2>
        <ul className="divide-y divide-border">
          {integrations.map(([name, on, env]) => (
            <li key={name} className="px-5 py-3 flex items-center gap-3 text-sm">
              <span className={`h-2 w-2 rounded-full ${on ? "bg-green-500" : "bg-muted-foreground/40"}`} aria-hidden />
              <span className="font-medium text-foreground">{name}</span>
              <span className={`text-xs font-semibold ${on ? "text-green-700 dark:text-green-300" : "text-muted-foreground"}`}>{on ? "Connected" : "Not configured"}</span>
              <code className="ml-auto text-xs text-muted-foreground">{env}</code>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
