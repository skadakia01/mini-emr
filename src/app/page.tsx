import Link from "next/link"
import {
  ArrowRight, BadgeCheck, BarChart3, BellRing, Building2, CalendarCheck, CalendarRange, Check, ClipboardCheck, Cloud, CreditCard,
  DatabaseBackup, FileHeart, FileSignature, Globe, HeartPulse, KeyRound, Laptop, Languages, ListTodo, Lock, Monitor, Receipt, ScrollText, Server, ShieldCheck, Smartphone, Stethoscope, Tablet, UserCog, Users, Video, WifiOff,
} from "lucide-react"
import { BRAND } from "@/config/brand"
import ThemeToggle from "@/components/shared/ThemeToggle"
import InstallAppButton from "@/components/shared/InstallAppButton"
import WaitlistForm from "@/components/landing/WaitlistForm"

export const metadata = {
  title: { absolute: `${BRAND.name}: ${BRAND.tagline}` },
  description: "EHR, patient portal, scheduling, billing and workforce management in one secure platform for independent practices and multi-location groups.",
}

// Everything on this page describes what the product does today. No customer names, testimonials,
// usage numbers or prices: add real ones here when you have them.

const STANDARDS = ["HIPAA-ready controls", "FHIR R4 export", "X12 837P claims", "SSO (OpenID Connect)", "WCAG 2.2 AA tested", "Encrypted backups"]

const AT_A_GLANCE = [
  { value: "1", label: "platform for charting, scheduling, billing and staff" },
  { value: "6", label: "built-in staff roles with least-privilege access" },
  { value: "2", label: "portal languages: English and Spanish" },
  { value: "0", label: "card numbers stored on our servers" },
]

const MODULES = [
  {
    icon: Stethoscope, title: "Clinical charting", text: "A complete chart on one screen.",
    points: ["SOAP, progress, phone and procedure note templates", "E-signature locks notes; corrections are amendments", "Problems (ICD-10), vitals trends, immunizations, screenings", "Allergy-checked prescribing and one-click refill review", "Lab orders with result tracking and abnormal-result alerts"],
  },
  {
    icon: CalendarCheck, title: "Scheduling & access", text: "Fill the calendar without phone tag.",
    points: ["Online booking from each provider's real availability", "Multi-location, time-zone aware calendars", "Online check-in with forms and copay before arrival", "Built-in encrypted video visits, no extra vendor", "Reminders by email, text and push"],
  },
  {
    icon: HeartPulse, title: "Patient engagement", text: "A portal patients actually use.",
    points: ["Secure messaging with the care team", "Visit summaries in plain language", "Intake and consent forms signed online", "Caregiver access for parents and family", "Installable app in English and Spanish"],
  },
  {
    icon: Receipt, title: "Revenue cycle", text: "Get paid faster, with less chasing.",
    points: ["Invoices with a CPT fee schedule and A/R aging", "Electronic claims (X12 837P) to your clearinghouse", "Online card payments, saved cards, payment plans", "Branded statements with a pay-online QR code", "Copays collected at online check-in"],
  },
  {
    icon: Users, title: "Workforce", text: "Run the team, not spreadsheets.",
    points: ["Weekly team schedule builder; copy last week in one click", "Time clock with breaks, overtime and manager corrections", "Weekly timesheet approval and payroll CSV export", "Time-off requests with 14-day notice and PTO balances", "Kanban task board for every role"],
  },
  {
    icon: BarChart3, title: "Oversight & reporting", text: "Know what's happening across sites.",
    points: ["Practice KPIs and charts", "Tamper-evident audit log with integrity check", "Patients can see who opened their record", "Document review queue for everything patients send", "Encrypted full backups and one-step restore"],
  },
]

const JOURNEY = [
  { icon: CalendarCheck, title: "Book", text: "The patient picks an open time online, with any provider who takes online bookings." },
  { icon: ClipboardCheck, title: "Check in", text: "Three days before, they confirm details and insurance, sign forms and pay the copay." },
  { icon: Video, title: "Visit", text: "In person, or by encrypted video straight from the portal." },
  { icon: FileSignature, title: "Document", text: "The clinician signs a SOAP note; the patient gets a plain-language summary." },
  { icon: CreditCard, title: "Get paid", text: "Claim to the payer, statement to the patient, online payment or a payment plan." },
]

const ROLES = [
  { icon: Stethoscope, name: "Physicians & NPs", text: "Templates, e-signature, prescribing with allergy checks, lab orders and a task list that fills itself from abnormal results." },
  { icon: HeartPulse, name: "Nurses & MAs", text: "Vitals, specimen collection, results entry and video visits, without prescribing rights they don't need." },
  { icon: CalendarRange, name: "Front desk", text: "Registration, scheduling, check-in status, document review and the patient inbox. No clinical notes." },
  { icon: Receipt, name: "Billing", text: "Invoices, payments, insurance, claims and payment plans, with read-only demographics." },
  { icon: Building2, name: "Practice managers", text: "Team schedules, time off, timesheets, locations and reports. No clinical access." },
  { icon: UserCog, name: "Administrators & IT", text: "Staff and roles, SSO and 2FA policy, audit log, backups, integrations, all from one console." },
]

const SECURITY = [
  { icon: KeyRound, title: "Identity", points: ["Single sign-on with Google Workspace, Microsoft Entra ID, Okta and any OIDC provider", "Two-factor authentication, enforceable practice-wide", "Account lockout and rate limits shared across servers", "Automatic sign-out after inactivity"] },
  { icon: Lock, title: "Data protection", points: ["Least-privilege roles checked on every request", "Encrypted in transit (HSTS) and encrypted backups", "Uploads type-checked, virus-scanned and sandboxed", "No health data in emails, texts, push alerts or error reports"] },
  { icon: ScrollText, title: "Accountability", points: ["Hash-chained audit log of every sign-in, view and change", "One-click integrity verification and CSV export", "Signed notes and forms can't be silently changed", "Patients can see every staff access to their chart"] },
  { icon: DatabaseBackup, title: "Resilience", points: ["Encrypted full backups with schema-checked restore", "Nightly database dumps in the self-hosted stack", "Health endpoint for uptime monitors", "Data-retention job that never deletes records"] },
]

const INTEGRATIONS = [
  { name: "Stripe", what: "Card payments, saved cards, plans" },
  { name: "Clearinghouses", what: "X12 837P claim submission" },
  { name: "FHIR R4", what: "Standard patient data export" },
  { name: "Google · Microsoft · Okta", what: "Staff single sign-on (OIDC)" },
  { name: "Twilio", what: "Text-message reminders and alerts" },
  { name: "Resend", what: "Transactional email" },
  { name: "Amazon S3 · Cloudflare R2", what: "Document storage" },
  { name: "ClamAV", what: "Virus scanning for uploads" },
  { name: "Sentry", what: "Error tracking (scrubbed)" },
  { name: "Web Push", what: "Alerts on phones and desktops" },
]

const DEPLOY = [
  { icon: Cloud, name: "Managed cloud", text: "Run on Vercel and a managed Postgres in minutes. Scheduled jobs and backups included.", points: ["Zero servers to maintain", "Automatic HTTPS", "Scales with your practice"] },
  { icon: Server, name: "Your own cloud", text: "One Docker Compose file on any VM in your AWS, Google Cloud or Azure account, under your BAA.", points: ["HTTPS, Postgres, video relay, virus scanner, backups", "Data never leaves your account", "Upgrade with one command"] },
  { icon: Building2, name: "Enterprise", text: "For groups and health systems that need more control and support.", points: ["SSO-only sign-in for staff", "Dedicated environment and onboarding", "Security review and BAA support"] },
]

const PLANS = [
  { name: "Practice", who: "Solo and small practices", points: ["Charting, scheduling and the patient portal", "Online booking, check-in and forms", "Billing, statements and card payments", "Email support"] },
  { name: "Group", who: "Multi-provider, multi-location groups", featured: true, points: ["Everything in Practice", "Claims, payment plans and reports", "Workforce: schedules, time clock, timesheets, PTO", "Text-message reminders and SSO"] },
  { name: "Enterprise", who: "Health systems and MSOs", points: ["Everything in Group", "Self-hosted or dedicated cloud", "SSO-only access and custom roles review", "Onboarding, security review and priority support"] },
]

const FAQ = [
  { q: "When can we start?", a: "We're onboarding a small group of early-access practices. Request access and we'll be in touch about timing, migration and pricing." },
  { q: "Is it HIPAA compliant?", a: "It ships with the technical safeguards HIPAA expects: access control, unique logins with 2FA or SSO, audit controls, integrity protections and encryption in transit. Compliance also depends on hosting under a BAA and your own policies; we provide a go-live checklist covering vendors, risk assessment and breach response." },
  { q: "Can we host it ourselves?", a: "Yes. The whole stack (app, database, HTTPS, video relay, virus scanner and nightly encrypted backups) runs from one Docker Compose file on a VM in your own cloud account." },
  { q: "Do patients need to download an app?", a: "No. The portal works in any browser and can be installed to the home screen or dock on iPhone, Android, Mac and Windows, with no app store." },
  { q: "What about our existing data?", a: "Patients, appointments and medications can be imported, and every record can be exported as standard FHIR R4. Talk to us about your current system during onboarding." },
  { q: "How do video visits work?", a: "Visits run in the browser over an encrypted, peer-to-peer connection, with a relay server you control for strict networks. There's no third-party video vendor seeing your calls." },
  { q: "Can staff track their hours here?", a: "Yes. Staff clock in and out from the top bar, see their schedule and request time off; managers build the schedule, approve time off and timesheets, and export hours for payroll." },
  { q: "Can I try it now?", a: "Yes. The demo portal and staff console are live: use the sign-in links at the top of the page." },
]

const section = "mx-auto max-w-6xl scroll-mt-20 px-4 sm:px-6"
const eyebrow = "text-sm font-semibold text-primary"
const h2 = "mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground">Skip to main content</a>

      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary"><HeartPulse className="h-4 w-4 text-primary-foreground" aria-hidden /></div>
            <span className="font-bold">{BRAND.name}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex" aria-label="Sections">
            <a href="#platform" className="hover:text-foreground">Platform</a>
            <a href="#solutions" className="hover:text-foreground">Solutions</a>
            <a href="#security" className="hover:text-foreground">Security</a>
            <a href="#integrations" className="hover:text-foreground">Integrations</a>
            <a href="#deployment" className="hover:text-foreground">Deployment</a>
            <a href="#plans" className="hover:text-foreground">Plans</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link href="/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted md:block">Patient sign in</Link>
            <Link href="/admin/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted md:block">Staff sign in</Link>
            <a href="#contact" className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">Request access</a>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
          <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500" aria-hidden /> Early access for independent practices and multi-location groups
            </span>
            <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
              The operating system for modern medical practices
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground text-pretty">
              EHR, patient portal, scheduling, telehealth, billing and workforce management in one secure platform, so your team spends its day on patients instead of software.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a href="#contact" className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">Request early access <ArrowRight className="h-4 w-4" aria-hidden /></a>
              <Link href="/admin/login" className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-3 text-sm font-semibold hover:bg-muted">Explore the live demo</Link>
            </div>
            <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground" aria-label="Standards and safeguards">
              {STANDARDS.map((s) => <li key={s} className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-primary" aria-hidden />{s}</li>)}
            </ul>

            {/* Illustrative product preview: not real data. */}
            <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-border bg-card p-2 shadow-2xl shadow-primary/10" role="img" aria-label="Illustration of the staff console: dashboard, today's visits and a task board">
              <div className="flex items-center gap-1.5 px-3 py-2" aria-hidden>
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-yellow-400" /><span className="h-2.5 w-2.5 rounded-full bg-green-400" />
              </div>
              <div className="grid grid-cols-12 gap-2 rounded-xl bg-muted/50 p-2 text-left sm:p-3" aria-hidden>
                <div className="col-span-3 hidden space-y-1 rounded-lg bg-card p-3 sm:block">
                  {["Dashboard", "Patients", "Tasks", "Patient schedule", "My schedule", "Workforce", "Billing", "Audit log"].map((n, i) => (
                    <div key={n} className={`rounded-md px-2 py-1.5 text-xs font-medium ${i === 0 ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}>{n}</div>
                  ))}
                </div>
                <div className="col-span-12 space-y-2 sm:col-span-9">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[["Today", "14 visits"], ["Checked in", "6"], ["My tasks", "3"], ["On shift", "9 staff"]].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-card p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{k}</p>
                        <p className="mt-1 text-lg font-bold">{v}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-card p-3">
                      <p className="mb-2 text-xs font-semibold">Today&apos;s visits</p>
                      {[["9:00", "Annual physical", "Completed"], ["9:30", "BP follow-up", "Checked in"], ["10:15", "Video visit", "Scheduled"]].map(([t, d, s]) => (
                        <div key={t} className="flex items-center gap-3 border-t border-border py-2 text-xs first:border-0">
                          <span className="w-10 font-semibold tabular-nums">{t}</span>
                          <span className="flex-1 text-muted-foreground">{d}</span>
                          <span className="rounded-full bg-muted px-2 py-0.5 font-medium">{s}</span>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-card p-3">
                      {[["To do", ["Call re: A1c", "Restock vaccines"]], ["In progress", ["Prior auth"]], ["Done", ["No-show report"]]].map(([col, cards]) => (
                        <div key={col as string} className="rounded-md bg-muted/60 p-1.5">
                          <p className="mb-1 text-[10px] font-semibold text-muted-foreground">{col as string}</p>
                          {(cards as string[]).map((c) => <p key={c} className="mb-1 rounded bg-card px-1.5 py-1 text-[10px] shadow-sm">{c}</p>)}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* At a glance */}
        <section aria-label="At a glance" className="border-y border-border bg-muted/40">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4">
            {AT_A_GLANCE.map(({ value, label }) => (
              <div key={label} className="text-center">
                <dt className="sr-only">{label}</dt>
                <dd className="text-4xl font-bold tracking-tight text-foreground">{value}</dd>
                <dd className="mt-1 text-sm text-foreground/80">{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Platform */}
        <section id="platform" className={`${section} py-20`}>
          <div className="max-w-2xl">
            <p className={eyebrow}>The platform</p>
            <h2 className={h2}>Six products&apos; worth of work in one login</h2>
            <p className="mt-4 text-muted-foreground">Replace the separate EHR, portal, scheduler, billing tool and staff-scheduling spreadsheet with one system that shares the same patient, the same calendar and the same audit trail.</p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(({ icon: Icon, title, text, points }) => (
              <article key={title} className="flex flex-col rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-md">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></div>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {points.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden />{p}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Patient journey */}
        <section aria-labelledby="journey-heading" className="border-y border-border bg-muted/40">
          <div className={`${section} py-20`}>
            <p className={eyebrow}>One connected visit</p>
            <h2 id="journey-heading" className={h2}>From booking to payment, without re-typing anything</h2>
            <ol className="mt-12 grid gap-4 md:grid-cols-5">
              {JOURNEY.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="relative rounded-2xl border border-border bg-card p-5">
                  <span className="text-xs font-semibold text-muted-foreground">Step {i + 1}</span>
                  <Icon className="mt-3 h-6 w-6 text-primary" aria-hidden />
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Solutions */}
        <section id="solutions" className={`${section} py-20`}>
          <p className={eyebrow}>Solutions by role</p>
          <h2 className={`${h2} max-w-3xl`}>Everyone sees exactly what their job needs, and nothing more</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {ROLES.map(({ icon: Icon, name, text }) => (
              <div key={name} className="rounded-2xl border border-border bg-card p-6">
                <Icon className="h-6 w-6 text-primary" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {[
              { icon: Languages, title: "Bilingual portal", text: "Patients choose English or Spanish; their choice follows them across devices." },
              { icon: BellRing, title: "Reach patients their way", text: "Email, text or push, chosen by the patient, and never with medical details in the message." },
              { icon: ListTodo, title: "Nothing falls through", text: "Abnormal labs, urgent screenings and failed payments become tasks on the right person's board." },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4 rounded-2xl border border-dashed border-border p-5">
                <Icon className="h-5 w-5 flex-shrink-0 text-primary" aria-hidden />
                <div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{text}</p></div>
              </div>
            ))}
          </div>
        </section>

        {/* Security */}
        <section id="security" className="scroll-mt-20 bg-slate-950 text-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><ShieldCheck className="h-6 w-6" aria-hidden /></div>
              <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Security and compliance, on by default</h2>
              <p className="mt-4 text-slate-300">Health data deserves more than a login screen. These protections aren&apos;t settings to find; they&apos;re how the product works, with the critical paths covered by automated tests.</p>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              {SECURITY.map(({ icon: Icon, title, points }) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <h3 className="flex items-center gap-2 font-semibold"><Icon className="h-5 w-5 text-sky-300" aria-hidden />{title}</h3>
                  <ul className="mt-4 space-y-2 text-sm text-slate-300">
                    {points.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-sky-300" aria-hidden />{p}</li>)}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm text-slate-400">Includes a HIPAA go-live checklist: which vendors need a BAA, the risk assessment, retention rules and breach response.</p>
          </div>
        </section>

        {/* Integrations */}
        <section id="integrations" className={`${section} py-20`}>
          <div className="grid gap-10 lg:grid-cols-3">
            <div>
              <p className={eyebrow}>Integrations & standards</p>
              <h2 className={h2}>Works with the tools you already trust</h2>
              <p className="mt-4 text-muted-foreground">Connect only what you need; every integration is optional and off until you add its keys. Data leaves in standard formats, so you&apos;re never locked in.</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
              {INTEGRATIONS.map(({ name, what }) => (
                <li key={name} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
                  <Globe className="h-5 w-5 flex-shrink-0 text-muted-foreground" aria-hidden />
                  <div><p className="text-sm font-semibold">{name}</p><p className="text-xs text-muted-foreground">{what}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Deployment & platforms */}
        <section id="deployment" className="scroll-mt-20 border-y border-border bg-muted/40">
          <div className={`${section} py-20`}>
            <p className={eyebrow}>Deployment</p>
            <h2 className={h2}>Your cloud, ours, or something in between</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {DEPLOY.map(({ icon: Icon, name, text, points }) => (
                <div key={name} className="rounded-2xl border border-border bg-card p-6">
                  <Icon className="h-6 w-6 text-primary" aria-hidden />
                  <h3 className="mt-4 text-lg font-semibold">{name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                  <ul className="mt-4 space-y-1.5 text-sm">{points.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden />{p}</li>)}</ul>
                </div>
              ))}
            </div>
            <div className="mt-12 rounded-2xl border border-border bg-card p-6 text-center">
              <h3 className="text-lg font-semibold">Installs like a native app on every screen</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">Add it to the home screen or dock. It opens in its own window, updates itself and never stores health data on the device.</p>
              <ul className="mx-auto mt-6 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
                {([[Smartphone, "iPhone & Android"], [Tablet, "iPad & tablets"], [Laptop, "Mac"], [Monitor, "Windows & Linux"]] as const).map(([Icon, label]) => (
                  <li key={label} className="rounded-xl border border-border p-4"><Icon className="mx-auto h-6 w-6 text-primary" aria-hidden /><p className="mt-2 text-sm font-medium">{label}</p></li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <InstallAppButton />
                <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><WifiOff className="h-3.5 w-3.5" aria-hidden /> Clear offline screen when the connection drops</span>
              </div>
            </div>
          </div>
        </section>

        {/* Plans */}
        <section id="plans" className={`${section} py-20`}>
          <div className="mx-auto max-w-2xl text-center">
            <p className={eyebrow}>Plans</p>
            <h2 className={h2}>Start small, grow into it</h2>
            <p className="mt-4 text-muted-foreground">Early-access pricing is set with each practice. Tell us about yours and we&apos;ll send a quote.</p>
          </div>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {PLANS.map(({ name, who, points, featured }) => (
              <div key={name} className={`flex flex-col rounded-2xl border p-6 ${featured ? "border-primary shadow-lg shadow-primary/10" : "border-border"} bg-card`}>
                {featured && <span className="mb-3 w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Most popular</span>}
                <h3 className="text-xl font-bold">{name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{who}</p>
                <ul className="mt-6 flex-1 space-y-2 text-sm">{points.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden />{p}</li>)}</ul>
                <a href="#contact" className={`mt-6 rounded-lg px-4 py-2.5 text-center text-sm font-semibold ${featured ? "bg-primary text-primary-foreground hover:opacity-90" : "border border-border hover:bg-muted"}`}>
                  {name === "Enterprise" ? "Talk to us" : "Request access"}
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-20 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">Frequently asked questions</h2>
          <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-card">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {q}
                  <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Contact / waitlist */}
        <section id="contact" className={`${section} pb-24`}>
          <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-primary-foreground sm:px-12">
            <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
            <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">See it with your own workflows</h2>
                <p className="mt-3 max-w-md text-primary-foreground/85">Tell us about your practice. We&apos;ll walk you through a demo, a migration plan and a security review, at your pace.</p>
                <ul className="mt-6 space-y-2 text-sm">
                  {["Guided demo with your scenarios", "Data migration and FHIR export", "BAA and HIPAA go-live checklist"].map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4" aria-hidden />{p}</li>)}
                </ul>
              </div>
              <div className="rounded-2xl bg-background p-5 text-foreground shadow-xl"><WaitlistForm /></div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-5">
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary"><HeartPulse className="h-4 w-4 text-primary-foreground" aria-hidden /></div>
              <span className="font-bold">{BRAND.name}</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{BRAND.description}</p>
          </div>
          {[
            { title: "Product", links: [["Platform", "#platform"], ["Integrations", "#integrations"], ["Deployment", "#deployment"], ["Plans", "#plans"]] },
            { title: "Trust", links: [["Security", "#security"], ["FAQ", "#faq"], ["Request access", "#contact"]] },
            { title: "Sign in", links: [["Patient portal", "/login"], ["Staff console", "/admin/login"]] },
          ].map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <p className="text-sm font-semibold">{title}</p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {links.map(([label, href]) => <li key={label}>{href.startsWith("/") ? <Link href={href} className="hover:text-foreground">{label}</Link> : <a href={href} className="hover:text-foreground">{label}</a>}</li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-border">
          <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted-foreground sm:px-6">
            © {new Date().getFullYear()} {BRAND.name}. Early access. <FileHeart className="inline h-3.5 w-3.5 align-text-bottom" aria-hidden /> Built for HIPAA workflows; compliance also depends on hosting under a BAA and your own policies.
          </p>
        </div>
      </footer>
    </div>
  )
}
