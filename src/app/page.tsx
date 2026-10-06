import Link from "next/link"
import {
  Activity, BellRing, CalendarCheck, ClipboardList, FileHeart, FlaskConical, HeartPulse,
  KeyRound, Laptop, Lock, MessagesSquare, Monitor, Pill, ScrollText, Search, ShieldCheck, Smartphone,
  Stethoscope, Tablet, UserCog, Users, WifiOff,
} from "lucide-react"
import { BRAND } from "@/config/brand"
import ThemeToggle from "@/components/shared/ThemeToggle"
import InstallAppButton from "@/components/shared/InstallAppButton"
import WaitlistForm from "@/components/landing/WaitlistForm"

export const metadata = { title: { absolute: `${BRAND.name}: ${BRAND.tagline}` } }

const FEATURE_GROUPS = [
  {
    title: "Clinical charting",
    blurb: "Everything a clinician needs on one screen.",
    items: [
      { icon: ClipboardList, name: "Problem list", text: "Diagnoses with ICD-10 codes, onset dates and active/resolved status." },
      { icon: HeartPulse, name: "Vitals & trends", text: "Blood pressure, heart rate, weight, SpO₂ and more, charted over time." },
      { icon: FlaskConical, name: "Lab results", text: "Reference ranges with automatic high, low and critical flags." },
      { icon: Pill, name: "Safer prescribing", text: "Allergy checks block conflicting prescriptions unless explicitly overridden." },
      { icon: ScrollText, name: "Clinical notes", text: "Append-only notes with author and timestamp, never silently edited." },
    ],
  },
  {
    title: "Practice operations",
    blurb: "Run the front desk without the spreadsheets.",
    items: [
      { icon: CalendarCheck, name: "Scheduling", text: "Recurring visits with durations, and a status for every single visit." },
      { icon: Activity, name: "Today board", text: "Mark visits completed or no-show as they happen; track your no-show rate." },
      { icon: BellRing, name: "Reminders", text: "Automatic appointment reminder emails the day before." },
      { icon: Search, name: "Instant search", text: "⌘K to jump to any patient by name, email or phone." },
      { icon: Pill, name: "Refill queue", text: "Patients request refills; clinicians approve or deny in one click." },
    ],
  },
  {
    title: "Patient experience",
    blurb: "A portal patients actually use.",
    items: [
      { icon: MessagesSquare, name: "Secure messaging", text: "Private conversations with the care team, not email." },
      { icon: FileHeart, name: "Health record", text: "Problems, vitals, labs and medications, printable any time." },
      { icon: CalendarCheck, name: "Self-service", text: "Cancel a visit, add it to a calendar, request refills, update details." },
      { icon: KeyRound, name: "Account control", text: "Password reset by email; changing it signs out every other device." },
    ],
  },
]

const ROLES = [
  { icon: UserCog, name: "Administrators", text: "Manage staff and roles, review the full audit log, oversee the practice." },
  { icon: Stethoscope, name: "Clinicians", text: "Chart, prescribe, review labs and refills, message patients." },
  { icon: Users, name: "Front desk", text: "Register patients, schedule visits and handle the inbox, without seeing clinical notes." },
]

const SECURITY = [
  "Role-based access with a single permission matrix, enforced on every request",
  "Audit log of every sign-in, failed sign-in and change to patient data",
  "Sessions expire after 8 hours and are revoked on password change or deactivation",
  "Rate-limited, timing-safe sign-in that never reveals which accounts exist",
  "Strict security headers and no caching of health data, on the server or the device",
  "Every input validated on the server; clinical notes are append-only",
]

const FAQ = [
  {
    q: "When does it launch?",
    a: "We're onboarding a small group of early-access practices first. Join the waitlist and we'll reach out as spots open.",
  },
  {
    q: "Is it a real app or a website?",
    a: "Both. It runs in any browser, and you can install it to your home screen or dock on iPhone, Android, Mac and Windows, with its own icon and window and no app store needed.",
  },
  {
    q: "Is it HIPAA compliant?",
    a: "It's built for HIPAA workflows: access controls, audit logging, session controls and encryption in transit. Compliance also depends on your hosting, a signed BAA and your own policies; we'll provide what you need during onboarding.",
  },
  {
    q: "Can patients use it on their phones?",
    a: "Yes. The patient portal is designed mobile-first, with a native-style tab bar when installed.",
  },
  {
    q: "Can I try it now?",
    a: "Yes. The demo portal and staff console are live. Use the sign-in links at the top of this page.",
  },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <HeartPulse className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold">{BRAND.name}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex" aria-label="Sections">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#teams" className="hover:text-foreground">For teams</a>
            <a href="#security" className="hover:text-foreground">Security</a>
            <a href="#platforms" className="hover:text-foreground">Platforms</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link href="/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted sm:block">Patient sign in</Link>
            <Link href="/admin/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted sm:block">Staff sign in</Link>
            <a href="#waitlist" className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">Join waitlist</a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
          <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500" /> Coming soon · early access open
            </span>
            <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
              {BRAND.tagline}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground text-pretty">{BRAND.description}</p>
            <div id="hero-waitlist" className="mx-auto mt-8 max-w-md">
              <WaitlistForm compact />
              <p className="mt-3 text-xs text-muted-foreground">
                Or try the live demo: <Link href="/login" className="font-medium text-foreground underline underline-offset-2">patient portal</Link> ·{" "}
                <Link href="/admin/login" className="font-medium text-foreground underline underline-offset-2">staff console</Link>
              </p>
            </div>

            {/* Product preview: illustrative UI, not real data */}
            <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-border bg-card p-2 shadow-2xl shadow-primary/10" aria-label="Product preview" role="img">
              <div className="flex items-center gap-1.5 px-3 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-yellow-400" /><span className="h-2.5 w-2.5 rounded-full bg-green-400" />
              </div>
              <div className="grid grid-cols-12 gap-2 rounded-xl bg-muted/50 p-2 text-left sm:p-3">
                <div className="col-span-3 hidden space-y-1 rounded-lg bg-card p-3 sm:block">
                  {["Dashboard", "Patients", "Schedule", "Inbox", "Staff", "Audit log"].map((n, i) => (
                    <div key={n} className={`rounded-md px-2 py-1.5 text-xs font-medium ${i === 0 ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}>{n}</div>
                  ))}
                </div>
                <div className="col-span-12 space-y-2 sm:col-span-9">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[["Today", "14 visits"], ["Refills", "6 due"], ["Inbox", "3 unread"], ["No-show", "4%"]].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-card p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{k}</p>
                        <p className="mt-1 text-lg font-bold">{v}</p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg bg-card p-3">
                    <p className="mb-2 text-xs font-semibold">Today&apos;s visits</p>
                    {[["9:00", "Annual physical", "Completed"], ["9:30", "Follow-up · BP check", "Checked in"], ["10:15", "New patient intake", "Scheduled"]].map(([t, d, s]) => (
                      <div key={t} className="flex items-center gap-3 border-t border-border py-2 text-xs first:border-0">
                        <span className="w-10 font-semibold tabular-nums">{t}</span>
                        <span className="flex-1 text-muted-foreground">{d}</span>
                        <span className="rounded-full bg-muted px-2 py-0.5 font-medium">{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">Everything in one place</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">From the first phone call to the follow-up lab</h2>
          </div>
          <div className="mt-12 space-y-14">
            {FEATURE_GROUPS.map((g) => (
              <div key={g.title}>
                <div className="mb-5 flex items-baseline gap-3">
                  <h3 className="text-lg font-semibold">{g.title}</h3>
                  <p className="text-sm text-muted-foreground">{g.blurb}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map(({ icon: Icon, name, text }) => (
                    <div key={name} className="rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <p className="mt-4 font-semibold">{name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Teams */}
        <section id="teams" className="scroll-mt-20 border-y border-border bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <p className="text-sm font-semibold text-primary">Built for the whole team</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Everyone sees exactly what their job needs</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {ROLES.map(({ icon: Icon, name, text }) => (
                <div key={name} className="rounded-2xl border border-border bg-card p-6">
                  <Icon className="h-6 w-6 text-primary" />
                  <p className="mt-4 text-lg font-semibold">{name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Security that&apos;s on by default</h2>
              <p className="mt-4 text-muted-foreground">
                Health data deserves more than a login screen. These protections aren&apos;t settings you have to find; they&apos;re how the product works.
              </p>
            </div>
            <ul className="grid gap-3">
              {SECURITY.map((s) => (
                <li key={s} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm">
                  <Lock className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" /> {s}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Platforms */}
        <section id="platforms" className="scroll-mt-20 border-y border-border bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
            <p className="text-sm font-semibold text-primary">One app, every screen</p>
            <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Install it like a native app</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Add {`${BRAND.name} `}to your home screen or dock. It opens in its own window, updates itself, and shows a clear offline screen when there&apos;s no connection, without storing health data on the device.
            </p>
            <div className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
              {[[Smartphone, "iPhone & Android"], [Tablet, "iPad & tablets"], [Laptop, "Mac"], [Monitor, "Windows & Linux"]].map(([Icon, label]) => {
                const I = Icon as typeof Smartphone
                return (
                  <div key={label as string} className="rounded-2xl border border-border bg-card p-5">
                    <I className="mx-auto h-7 w-7 text-primary" />
                    <p className="mt-3 text-sm font-medium">{label as string}</p>
                  </div>
                )
              })}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <InstallAppButton />
              <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><WifiOff className="h-3.5 w-3.5" /> Shows a clear offline screen when you lose connection</span>
            </div>
          </div>
        </section>

        {/* Waitlist */}
        <section id="waitlist" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-primary-foreground sm:px-12">
            <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
            <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Be first in line</h2>
                <p className="mt-3 max-w-md text-primary-foreground/80">
                  We&apos;re opening early access to a small number of practices. Tell us a little about yours and we&apos;ll be in touch.
                </p>
              </div>
              <div className="rounded-2xl bg-background p-5 text-foreground shadow-xl">
                <WaitlistForm />
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-24 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">Questions</h2>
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
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} {BRAND.name}. Launching soon.</p>
          <div className="flex gap-5">
            <Link href="/login" className="hover:text-foreground">Patient portal</Link>
            <Link href="/admin/login" className="hover:text-foreground">Staff console</Link>
            <a href="#waitlist" className="hover:text-foreground">Waitlist</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
