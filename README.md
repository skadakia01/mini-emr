# Mini EMR

A full-stack Electronic Medical Records system with a **patient portal** and a **role-based staff console**. Started as a take-home exercise for Zealthy; see [CHANGELOG.md](CHANGELOG.md) for what's been added since.

**Landing page** (`/`): enterprise product page (platform modules, patient journey, solutions by role, security and compliance, integrations, deployment options, plans, FAQ) with an early-access form and links to both demos. **Installable** on iPhone, Android, Mac and Windows as a PWA.

**Patient portal** (`/login`): sidebar layout matching the staff console (slide-out menu on phones), **English and Spanish**; dashboard, **online booking**, **online check-in** with copay, appointments with self-cancel and calendar export, **intake and consent forms signed online**, **visit summaries**, **caregiver (proxy) access**, medications with refill requests, health record (conditions, vitals charts, labs, immunizations; printable; FHIR download), secure messaging, **video visits**, billing & insurance with **saved cards and payment plans**, documents, PHQ-9/GAD-7 check-ins, push / email / **text** notifications with per-patient preferences.

**Staff console** (`/admin`): individual logins with ten roles (Admin, Clinician, Nurse, Medical assistant, Lab technician, Front desk, Care coordinator, Biller, Practice manager, Compliance officer); sidebar console with ⌘K search; patient chart (overview, problems, vitals, labs, allergies, **signed SOAP notes with templates and amendments**), **lab orders and result tracking**, **tasks**, **provider availability**, practice-wide **documents with a review queue**, day/week schedule across **multiple locations**, **telehealth**, prescribing with allergy checks, refill review, secure inbox, **billing & A/R**, documents, immunizations, screenings, reports, staff management, audit log, waitlist. **Single sign-on**, account lockout and idle sign-out for staff. **Kanban task board** with drag and drop, and **workforce management**: team shift schedule, time clock, timesheets with approval and payroll export, and time-off requests with PTO balances.

**Production readiness (v4.2)**: shared rate limiting (Postgres or Redis), documents in S3-compatible storage with ClamAV virus scanning, structured logs and Sentry error reports, Playwright browser tests with accessibility checks in CI, an uptime workflow, a data-retention job, and a [HIPAA compliance checklist](docs/COMPLIANCE.md).

---

## Requirements Checklist

| Requirement | Status |
|---|---|
| React / Next.js frontend | ✅ Next.js 16 App Router |
| Seed data from provided JSON gist | ✅ `prisma/seed.ts` fetches live from the gist |
| Prescription form: medication, dosage, qty, refill date, refill schedule | ✅ All fields, medication list matches gist exactly |
| Appointment form: provider (free text), date/time, repeat schedule, end recurring | ✅ Repeat: None / Weekly / Biweekly / Monthly + optional end date |
| New patient creation with settable password | ✅ Admin "New Patient" form includes password field |
| Patient portal login at `/` | ✅ Split-layout login page at root |
| Portal main page = summary of key patient data + upcoming appointments/refills | ✅ Dashboard with stats, upcoming items, patient info card |
| Drill down into appointments (3-month schedule) | ✅ `/appointments` — expanded recurring schedule, grouped by month |
| Drill down into medications / refills (3-month schedule) | ✅ `/prescriptions` — per-medication cards with all upcoming refill dates |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.9 (App Router, TypeScript) |
| Database ORM | Prisma 6 |
| Database | PostgreSQL (local via Docker, Neon/Supabase in prod) |
| Auth (patients) | NextAuth v4 — Credentials provider, JWT sessions |
| Auth (admin) | HMAC-signed, expiring httpOnly session cookie |
| Validation | Zod v4 on every API route (client + server) |
| Theming | next-themes — light / dark / system |
| Testing / CI | `node:test` via tsx · GitHub Actions (lint, typecheck, test, build) |
| UI Components | shadcn/ui v4 (Base UI) |
| Styling | Tailwind CSS v4 |
| Date math | date-fns v4 |
| Icons | lucide-react |
| Form handling | react-hook-form + Zod |
| Toast notifications | sonner |

---

## Architecture Overview

```
src/
├── app/
│   ├── (portal)/               # Patient-facing route group
│   │   ├── page.tsx            # / — login page
│   │   ├── dashboard/          # /dashboard — summary
│   │   ├── appointments/       # /appointments — 3-month schedule
│   │   └── prescriptions/      # /prescriptions — 3-month refills
│   ├── admin/
│   │   ├── login/              # /admin/login — admin password page (no nav)
│   │   └── (protected)/        # nav layout + page-level admin check
│   │       ├── page.tsx        # /admin — practice dashboard
│   │       └── patients/[id]/  # /admin/patients/:id — patient detail
│   └── api/
│       ├── auth/[...nextauth]/ # NextAuth handler
│       ├── admin/auth/         # Admin session login/logout
│       ├── patients/           # CRUD
│       ├── appointments/       # CRUD
│       ├── prescriptions/      # CRUD
│       ├── portal/me/          # Logged-in patient data
│       ├── portal/calendar/    # .ics export of the 3-month schedule
│       └── health/             # Health check
├── components/
│   ├── admin/                  # PatientTable, PatientDetailClient, forms
│   ├── portal/                 # LoginForm, PortalNav
│   └── ui/                     # shadcn/ui primitives
├── config/
│   └── medications.ts          # Medication + dosage list (matches gist)
├── lib/
│   ├── auth.ts                 # NextAuth authOptions
│   ├── auth-guard.ts           # Server-side patient session helpers
│   ├── admin-session.ts        # Signed admin session tokens
│   ├── api.ts                  # requireAdmin, parseBody, rateLimit, audit
│   ├── validation.ts           # Zod schemas for every write
│   ├── prisma.ts               # Prisma client singleton
│   └── schedule-utils.ts       # Recurring schedule expansion (appointments + prescriptions)
├── proxy.ts                    # Middleware — protects portal + admin routes
└── types/next-auth.d.ts        # Session/JWT type augmentation
prisma/
├── schema.prisma               # Patient, Appointment, Prescription models
├── migrations/                 # Auto-generated migration history
└── seed.ts                     # Fetches from gist and seeds the database
```

### Key design decisions

- **Route groups** — `(portal)` groups patient pages under a shared authenticated layout while keeping `/` at the root.
- **Recurring schedule expansion** — `schedule-utils.ts` expands WEEKLY / BIWEEKLY / MONTHLY appointments and prescriptions into individual occurrences between `now` and `now + 3 months`. This runs server-side at render time — no cron jobs needed.
- **Dual auth** — patients use NextAuth JWT (email + password); admins use a separate signed session cookie. See [Security](#security).
- **Matching layouts** — `AdminShell` (staff) and `PortalShell` (patients) use the same sidebar, top bar and `max-w-7xl` content area, so both sides look and behave alike. Pages don't add their own outer padding; the shell does.
- **Proxy** — `src/proxy.ts` does fast redirects for signed-out users; route handlers and pages re-check authorization themselves.

---

## Local Development

### Prerequisites

- Node.js 20+
- PostgreSQL 15+ (or Docker)

### Setup

```bash
git clone https://github.com/YOUR_USERNAME/mini-emr.git
cd mini-emr
npm install

docker compose up -d          # local Postgres on :5432 (skip if you already run Postgres)
cp .env.example .env.local    # then fill in secrets: openssl rand -hex 32
cp .env.local .env            # Prisma CLI reads .env

npx prisma migrate deploy
npm run db:seed
npm run dev
```

`ADMIN_SESSION_SECRET` must be at least 32 characters — the app refuses to sign staff sessions otherwise.

Seeded staff (password `Staff123!` for all):

| Role | Email |
|---|---|
| Admin | admin@mini-emr.dev |
| Clinician | clinician@mini-emr.dev |
| Nurse | nurse@mini-emr.dev |
| Front desk | frontdesk@mini-emr.dev |
| Biller | billing@mini-emr.dev |
| Practice manager | manager@mini-emr.dev |
| Medical assistant | ma@mini-emr.dev |
| Lab technician | lab@mini-emr.dev |
| Care coordinator | coordinator@mini-emr.dev |
| Compliance officer | compliance@mini-emr.dev |

The seed also creates five more people in every role (60 staff in all), named `first.last@mini-emr.dev`, for example `aisha.rahman@mini-emr.dev` (Clinician), `grace.mitchell@mini-emr.dev` (Nurse) or `helen.brooks@mini-emr.dev` (Compliance officer). Everyone except admins and compliance officers has shifts last week, this week and next. Run `psql -c 'select name, email, role from "Staff" order by role'` for the full list.

Sign in as each one to see how the console changes: the sidebar, buttons and chart tabs only show what that role is allowed to do.

The seed also sets up demos for the v4.2 features: Dr. Casey Clinician and Nico Nurse take online bookings; Mark has a visit tomorrow (so online check-in is open), a signed visit note with a patient summary, an unsigned draft, an open and an overdue lab order, and tasks; Lisa has an insurance card waiting in the review queue and is Mark's caregiver (sign in as Lisa and use the **Viewing** switcher). The practice copay is $25.

Password-reset emails are printed to the dev server console unless `RESEND_API_KEY` is set.

Seeded patients (fetched from the [provided JSON gist](https://gist.github.com/sbraford/73f63d75bb995b6597754c1707e40cc2)):

| Name | Email | Password |
|---|---|---|
| Mark Johnson | mark@some-email-provider.net | Password123! |
| Lisa Smith | lisa@some-email-provider.net | Password123! |

Plus 15 more patients (password `Patient123!`), each with a date of birth, phone, address, a past and an upcoming visit, a medication and sometimes an allergy, spread across the six clinicians and both locations: James Wilson, Maria Garcia, Robert Brown, Linda Davis, Michael Miller, Patricia Martinez, David Anderson, Jennifer Taylor, William Thomas, Elizabeth Moore, Richard Jackson, Susan White, Joseph Harris, Karen Clark and Daniel Lewis. Emails are `first.last@example.com`, e.g. `james.wilson@example.com`.

## Application URLs

| URL | Description |
|---|---|
| `/` | Landing page + waitlist |
| `/login` | Patient portal login |
| `/dashboard` | Patient dashboard |
| `/appointments` | 3-month appointment schedule + "Add to calendar" (.ics), check-in buttons |
| `/appointments/book` | Book a visit online (open slots for the next 4 weeks) |
| `/appointments/check-in` | Online check-in: confirm details and insurance, sign forms, pay copay |
| `/forms` | Intake and consent forms to sign online (`/forms/:kind` to fill one in) |
| `/prescriptions` | 3-month refill schedule + request refill |
| `/health` | Visit summaries, tests ordered, conditions, allergies, meds, vitals charts, labs; print / save as PDF |
| `/messages` | Secure messages with the care team |
| `/visit/:room` | Video visit (opens 15 min before) |
| `/billing` | Balance, statements, insurance, saved cards; pay with a saved card or set up a payment plan from a statement |
| `/documents` | Upload / download documents |
| `/screenings` | PHQ-9 and GAD-7 check-ins |
| `/access-log` | Who accessed my record |
| `/profile` | Contact details, allergies, notification channels and language, caregiver access, change password |
| `/forgot-password` | Request a reset link (`/reset-password?token=…` completes it) |
| `/admin` | Practice dashboard: today's visits, refill requests, week ahead, patient search |
| `/admin/patients/:id` | Appointments, visit log, prescriptions, allergies and clinical notes |
| `/admin/patients` | Patient search + pagination |
| `/admin/tasks` | Kanban board (To do, In progress, Waiting, Done): My board, Team board, Completed list (`?patientId=` filters to one patient) |
| `/admin/my-schedule` | Everyone: my shifts this week, hours worked, PTO balance, time-off requests, my time entries |
| `/admin/workforce` | Admin/manager: team schedule (`?tab=schedule`), time-off approvals and PTO allowances (`tab=leave`), timesheets with approval and CSV export (`tab=timesheets`) |
| `/admin/availability` | Bookable hours, time off and online-booking settings: admins, managers, clinicians and nurses set their own; admins and managers set anyone's |
| `/admin/lab-orders` | Open lab orders practice-wide, overdue flagged |
| `/admin/documents` | Every patient's documents; "Needs review" queue for patient uploads and signed forms |
| `/admin/schedule` | Day / week agenda with provider filter |
| `/admin/billing` | A/R aging, open invoices; `/admin/billing/:id` invoice + payments |
| `/admin/reports` | KPIs and charts (Admin only) |
| `/admin/locations` | Clinics and time zones (Admin only) |
| `/admin/visit/:room` | Clinician side of a video visit |
| `/admin/settings` | Practice details, logo, 2FA policy, integration status |
| `/admin/backups` | Encrypted backup download, restore, history |
| `/admin/inbox` | Patient conversations (unread first) |
| `/admin/waitlist` | Landing-page sign-ups + CSV export (Admin only) |
| `/admin/staff` | Staff accounts and roles (Admin only) |
| `/admin/audit` | Filterable audit log (Admin only) |
| `/admin/account` | Change your own password |
| `/admin/login` | Staff login |
| `/api/health` | Health check for uptime monitors (checks DB) |
| `/api/cron/reminders` | Daily reminders by email / text / push (Vercel Cron, needs `CRON_SECRET`) |
| `/api/cron/payment-plans` | Daily: charges payment-plan installments that are due |
| `/api/cron/maintenance` | Daily: data-retention sweep (see [docs/COMPLIANCE.md](docs/COMPLIANCE.md)) |
| `/api/admin/sso/start` | Staff single sign-on (OIDC); callback at `/api/admin/sso/callback` |

---

## Roles

| Role | Who it's for | In short |
|---|---|---|
| **Admin** | Practice owner / IT | Everything, including staff, settings, backups and the audit log |
| **Clinician** | Physicians, NPs, PAs | Full chart, prescribing, refill decisions, video visits; no billing |
| **Nurse** | RNs, LPNs | Full chart (vitals, labs, notes), scheduling, video visits; **cannot prescribe or approve refills** |
| **Medical assistant** | CMAs, RMAs | Rooming, vitals, charting, specimen collection, scheduling; **no prescribing and no video visits** |
| **Lab technician** | MLTs, phlebotomists | Lab orders queue, specimen collection, result entry; chart **read-only**; no scheduling or billing |
| **Front desk** | Reception | Registration, scheduling, documents, billing and insurance; no clinical data |
| **Care coordinator** | Care/referral coordinators, social workers | Registration, scheduling, documents, waitlist, patient messages; chart **read-only** |
| **Biller** | Billing staff / coders | Invoices, payments, insurance, claims; **read-only** demographics, no clinical data |
| **Practice manager** | Operations lead | Scheduling, reports, locations, waitlist; billing read-only; no clinical data or staff admin |
| **Compliance officer** | Privacy / compliance lead | **Read-only** everything they need to audit: charts, billing, reports and the audit log; changes nothing |

| Permission | Admin | Clinician | Nurse | MA | Lab | Front desk | Coord. | Biller | Manager | Compliance |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| View patients and allergies | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Register / edit patients, send reset links | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | — |
| Schedule appointments, record visit status | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | — |
| Read the chart (notes, problems, vitals, labs), lab orders queue, FHIR | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | — | — | ✅ |
| Write notes, problems, vitals, immunizations, screenings; sign notes | ✅ | ✅ | ✅ | ✅ | — | — | — | — | — | — |
| Mark specimens collected, enter / remove lab results | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — | — | — |
| Join video visits | ✅ | ✅ | ✅ | — | — | — | — | — | — | — |
| Prescribe (allergy-checked), order labs, approve refills | ✅ | ✅ | — | — | — | — | — | — | — | — |
| Secure messaging inbox | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| View documents | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Upload / delete documents, review uploads, grant caregiver access | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | — |
| View billing and A/R | ✅ | — | — | — | — | ✅ | — | ✅ | ✅ | ✅ |
| Invoices, payments, insurance policies, claims | ✅ | — | — | — | — | ✅ | — | ✅ | — | — |
| Reports | ✅ | — | — | — | — | — | — | — | ✅ | ✅ |
| Waitlist | ✅ | — | — | — | — | — | ✅ | — | ✅ | — |
| Locations | ✅ | — | — | — | — | — | — | — | ✅ | — |
| Audit log | ✅ | — | — | — | — | — | — | — | — | ✅ |
| Tasks (create, complete, reassign) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit any provider's availability | ✅ | own | own | — | — | — | — | — | ✅ | — |
| Own schedule, clock in/out, request time off | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Build shifts, approve time off and timesheets, payroll export | ✅ | — | — | — | — | — | — | — | ✅ | — |
| Delete patients, manage staff, settings, backups | ✅ | — | — | — | — | — | — | — | — | — |

How it works:

- Permissions live in one place: `PERMISSIONS` in `src/lib/staff-session.ts`, built from small role groups (`CLINICAL`, `CHART_READERS`, `PRESCRIBERS`, `OPERATIONS`, `BILLING`). Role names and labels live in `src/config/roles.ts`.
- **Enforced on the server.** Every API route calls `requireStaff("permission")` and every page calls `requireStaffPage(...)`. Hiding buttons in the UI is only a convenience, not the protection.
- Role changes take effect on the next request because the role is read from the database each time, not stored in the session cookie.
- Allergies are visible to every role because they're a safety signal.
- Push notifications: new patient messages go to clinical, front-desk and care-coordination staff; urgent screening results go to Admin, Clinician and Nurse.
- **Adding a role:** add it to `enum StaffRole` in `prisma/schema.prisma`, create a migration (see Development Notes), add a label to `ROLE_LABEL` and a description to `ROLE_HELP` in `StaffManager.tsx`, then add it to the right groups in `PERMISSIONS`. The staff form and validation pick it up automatically. Add a line to the permission test in `src/lib/core.test.ts`.

## Security

Patient data is PHI, so the app treats every request as untrusted:

- **Authorization in every route handler and admin page**, not just the proxy (Next 16 docs: proxy is for optimistic checks only). Patient sessions can't reach admin APIs.
- **Staff sessions** are HMAC-signed `<staffId>.<issuedAt>.<expiry>` tokens, 8h TTL, `httpOnly` + `SameSite=Strict`. Role and active status are read from the database on every request, so role changes and deactivation take effect immediately.
- **Patient sessions** are NextAuth JWTs with an 8h max age.
- **Password changes and resets revoke every other session** (`passwordChangedAt` vs. session issue time). Reset tokens are single-use, expire in 1 hour, and only their SHA-256 hash is stored. Forgot-password answers identically for unknown emails.
- **Logins are timing-safe** against account enumeration and **rate-limited** (staff: 5 / 15 min / IP, patient: 10, reset requests: 5). Limits are shared by every server instance (a Postgres table, or Upstash Redis when configured).
- **Account lockout**: 5 wrong passwords (or 2FA codes) in a row lock the account for 15 minutes. Admins can unlock staff (Admin → Staff); a password reset unlocks patients.
- **Single sign-on** for staff with any OpenID Connect provider (PKCE, state and nonce checked). Accounts are matched by verified email and must already exist. `SSO_REQUIRED=true` turns off passwords for everyone but admins.
- **Idle sign-out**: staff after the minutes set in Settings (default 15), patients after 30, with a one-minute warning, shared across tabs. Video visits count as activity.
- **Caregiver access** is re-checked on every request, so revoking it takes effect at once. Audit entries record the person who actually acted. A caregiver can't change the patient's password or share their record.
- **Allergy check on prescribing**: the server rejects a prescription matching a recorded allergy unless the prescriber explicitly overrides, which is audited as `CREATE_ALLERGY_OVERRIDE`.
- **Signed notes are locked.** Drafts are private to their author and can be edited or discarded; once signed, a note can only be corrected with an amendment that's shown under it.
- **Input validation** with Zod on every write; unknown fields are stripped, which blocks mass assignment (e.g. moving an appointment to another patient).
- **Audit log** (`AuditLog` table) records every login, failed login, create, update, and delete with actor and IP. Shown on the admin dashboard.
- **Security headers**: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy; `Cache-Control: no-store` on all API responses.

- **Uploads**: type checked from the bytes, optional ClamAV scan (uploads are refused when the scanner is configured but down), stored in Postgres or S3-compatible storage, served with a sandboxed CSP.
- **Error reports** (Sentry) carry the route template, error type and a scrubbed stack only.

Known limits (marked `ponytail:` in code): allergy matching is by name only (no drug-class mapping); email and SMS have no retry queue; idle sign-out is enforced in the browser (the server still ends sessions after 8 hours); the PDF writer for signed forms handles text only.

## Deployment to Vercel + Neon PostgreSQL

Vercel builds run `prisma migrate deploy` automatically (see `vercel.json`), so you only need a hosted Postgres database.

### Step 1 — Create a Neon PostgreSQL database

1. Sign up at [neon.tech](https://neon.tech) (free tier is sufficient)
2. Create a new project
3. Copy the **connection string** — it looks like: `postgresql://user:pass@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require`

### Step 2 — Push to GitHub

```bash
git add .
git commit -m "switch to postgresql for production"
git push
```

### Step 3 — Connect repo to Vercel

1. Go to [vercel.com](https://vercel.com) → New Project → Import your GitHub repo
2. Vercel auto-detects Next.js — no framework changes needed
3. The `vercel.json` in the repo sets the build command to `npm run vercel-build`, which runs `prisma migrate deploy`, creates the first admin (`staff:bootstrap`, a no-op once one exists), then `next build`

### Step 4 — Set environment variables in Vercel

In your Vercel project → Settings → Environment Variables, add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your Neon connection string |
| `NEXTAUTH_SECRET` | Run `openssl rand -hex 32` and paste the output |
| `NEXTAUTH_URL` | `https://your-app.vercel.app` (your actual Vercel URL) |
| `ADMIN_SESSION_SECRET` | `openssl rand -hex 32` (32+ chars required) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | First admin account, created on deploy |
| `RESEND_API_KEY` / `EMAIL_FROM` | Required for password-reset, message-notification and reminder emails ([resend.com](https://resend.com)) |
| `CRON_SECRET` | Any long random string; Vercel Cron sends it to `/api/cron/reminders` |
| `PRACTICE_TIMEZONE` | e.g. `America/New_York`, fallback when a visit has no location |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Push notifications; generate once with `npx web-push generate-vapid-keys` |
| `TURN_URL` / `TURN_USERNAME` / `TURN_CREDENTIAL` | Optional TURN relay so video works on strict corporate/hospital networks |

### Step 5 — Deploy

Deploy, then sign in at `/admin/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` and add your team under **Staff**. Change the bootstrap password under **My account**.

> ⚠️ **Do not run `npm run db:seed` against production.** It deletes every table. It refuses to run when `NODE_ENV=production` unless `ALLOW_DESTRUCTIVE_SEED=yes` (only for a throwaway demo database).

### Upgrading from 1.1

- Set `ADMIN_EMAIL` (and keep `ADMIN_PASSWORD`); the next deploy creates that admin account. The old shared-password login no longer exists.
- Everyone, patients included, signs in again once after the upgrade.

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | `prisma generate` + production build |
| `npm run start` | Start production server |
| `npm test` | Unit tests (needs the database for the rate-limit test): schedule and slot math, time zones, session tokens, validation, S3 signing, PDF output, lockout, OIDC checks |
| `npm run test:e2e` | Playwright browser tests with axe accessibility checks (see below) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:seed` | **Wipes** and seeds demo data (gist patients + 6 staff + v4.2 demos) |
| `npm run staff:bootstrap` | Create the first admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` if none exists |

## Data Models

See [`prisma/schema.prisma`](prisma/schema.prisma). Core: `Patient`, `Appointment` (recurring series with `durationMinutes`), `Prescription`. Added in 1.2: `Staff` (roles), `AppointmentOutcome` (status per visit; no row = scheduled), `Allergy`, `ClinicalNote` (append-only), `RefillRequest`, `PasswordResetToken` (hashed). `AuditLog` records every login and change.

## Feature Walkthrough

### Patient Portal

1. **Navigation**: a left sidebar like the staff console's (Home, Visits, Medications, Health record, Messages with unread count, Check-ins, Documents, Billing), with your profile, theme toggle and sign-out at the bottom. On phones it opens from the ☰ button. The top bar has a **Message care team** shortcut.
1. **Login** (`/login`): email + password, with **Forgot password?** emailing a 1-hour single-use reset link
2. **Dashboard**: greeting, week-ahead stats, upcoming visits and refills, contact card with allergies
3. **Appointments**: every visit for the next 3 months with time range and status; **Cancel visit** (24h+ notice, one date only); **Add to calendar** (.ics, cancelled visits excluded)
4. **Prescriptions**: refill dates per medication, "Due soon" flags, **Request refill** with an optional note and live request status
5. **Profile**: edit phone and address, see allergies on file, choose email / text / push and English or Spanish, give or remove caregiver access, change password (signs out everywhere)
6. **Book a visit**: pick in person or video and a provider, then an open time; the server re-checks the slot so two people can't book the same one
7. **Check in online** (from 3 days before a visit): confirm details and insurance, sign any missing forms, pay the copay by card or at the desk; staff see "Checked in" on the dashboard
8. **Forms**: intake (yearly), consent to treatment, privacy notice and video-visit consent, signed by typing your name; each becomes a PDF in Documents
9. **Caregivers**: someone with access uses the **Viewing** switcher to manage the other person's portal
10. **Billing**: save a card with Stripe, pay a statement in one click, or split it into 2–12 monthly payments

### Staff Console

1. **Login** (`/admin/login`): personal email + password, 8h session
2. **Dashboard**: today's visits with one-click status (completed / no-show / cancelled), pending refill requests to approve or deny, week ahead, no-show rate, recent activity, and server-side patient search with pagination
3. **Patient detail**: allergy banner, then tabs for **Appointments** (series with duration), **Visits** (per-date status log, unrecorded past visits flagged), **Prescriptions** (allergy-checked), **Clinical** (allergies + append-only notes); send a password-reset link
4. **Staff** (Admin): add people, pick one of six roles (each with a one-line description of what it can do), change roles, reset passwords, deactivate (instant sign-out)
5. **Audit log** (Admin): filter by actor, action, and record type
6. **My account**: change your password (keeps this session, ends the others)
7. **Notes** tab: SOAP, progress, phone and procedure templates; save drafts, sign to lock, amend signed notes; an optional plain-language summary is shared with the patient when signed
8. **Lab orders**: order from the Labs tab, mark collected, link results to the order; abnormal results create a task for whoever ordered the test
9. **Tasks**: assign follow-ups to a person or a role, with due dates; "My tasks" is on the dashboard
10. **Availability**: weekly hours per location and visit type, time off, slot length, and whether patients can book online
11. **Documents**: every patient's files with a **Needs review** queue for patient uploads and signed forms
12. **Task board**: drag cards between To do, In progress, Waiting and Done (or use each card's "Move to" menu on touch screens and with a keyboard)
13. **My schedule** (everyone): this week's shifts, scheduled vs. worked hours, PTO left, time-off requests (planned leave needs 14 days' notice; sick leave can be same-day), and a **Clock in / Clock out** button in the top bar
14. **Workforce** (admin and manager): build the week's shifts per person and location, copy last week, approve or deny time off, set PTO allowances, review timesheets (overtime over 40 h/week, scheduled vs. worked), correct entries, approve weeks (locks them) and export a payroll CSV

---

## How the v3 features work

- **Telehealth**: the clinician's browser calls the patient's directly (WebRTC). Our server only relays the connection handshake through `/api/telehealth/:room/signals`, after checking the visit, the person and the time window. Video never touches our server and is encrypted end to end. Without a TURN server, roughly 1 in 10 strict networks can't connect; add one before relying on video for every patient.
- **Push**: subscriptions are stored per device; payloads are generic ("You have a new message") because they transit Apple/Google push services. Dead subscriptions are removed automatically.
- **Documents**: stored in Postgres (fine for thousands of files). Moving to S3 or Vercel Blob is a contained change in the upload/download routes.
- **Billing**: tracks charges and payments, including insurance payments you post from EOBs. Card processing (Stripe) and electronic claims (X12 837 via a clearinghouse) need accounts you'd open; the data model is ready for both.
- **Screenings**: PHQ-9/GAD-7 scored per the published instruments. Any non-zero answer to PHQ-9 item 9 is treated as urgent regardless of total score.

## Deploying with Docker (any cloud VM)

```bash
cp .env.example .env.production        # fill in DOMAIN, POSTGRES_PASSWORD, secrets, ENCRYPTION_KEY, TURN_SECRET…
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

| Service | What it does |
|---|---|
| `caddy` | HTTPS with automatic Let's Encrypt certificates for `DOMAIN` |
| `app` | Next.js app; runs migrations and creates the first admin on start; health-checked |
| `db` | Postgres 17 with a persistent volume |
| `coturn` | TURN relay for video visits (UDP/TCP 3478, relay ports 49160–49200; open them in your firewall) |
| `backup` | Nightly `pg_dump`, encrypted with `ENCRYPTION_KEY`, kept `BACKUP_KEEP_DAYS` days in the `backups` volume |
| `clamav` | Virus scanner for uploads (the app uses it automatically; first start downloads signatures for a few minutes) |

Point a DNS A record for `DOMAIN` at the server first. Copy the `backups` volume off-site (e.g. `aws s3 sync` on a cron) for disaster recovery. If documents are in S3 (`S3_BUCKET`), they aren't inside database backups: turn on bucket versioning instead. Add the three `/api/cron/*` jobs to the server's crontab (daily, with the `CRON_SECRET` bearer header).

## Payments, claims and backups

- **Stripe**: set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`; add a webhook to `https://<domain>/api/stripe/webhook` for `checkout.session.completed`. Patients then see **Pay online** on open statements.
- **Claims**: fill in Settings (address, NPI, EIN), add the payer ID to each insurance policy, then file a claim from an invoice. Without `CLEARINGHOUSE_URL`, download the 837 file and upload it in your clearinghouse portal; record the payer's response on the claim and paid amounts post automatically.
- **Backups**: Admin → **Backups** downloads an encrypted copy of everything. Restores replace all data except the audit log, which is append-only and never rolled back. Keep `ENCRYPTION_KEY` somewhere safe: backups are unreadable without it.
- **Audit**: Admin → **Audit log → Verify integrity** re-checks the hash chain; any edited or deleted entry is reported by id.

## Installing the app

The app is a Progressive Web App: in Chrome/Edge (desktop or Android) use **Install app** on the landing page or the browser's install icon; on iPhone/iPad use **Share → Add to Home Screen**. The service worker caches only build assets and the offline screen, never patient data. Publishing to the App Store / Play Store means wrapping it with a tool like Capacitor; the codebase doesn't need to change.

## Workforce rules

- Weeks run Monday to Sunday in `PRACTICE_TIMEZONE`; shift times are wall-clock times there, so copying a week across a daylight-saving change keeps 9:00 at 9:00.
- Shifts can't overlap for the same person, can't be longer than 16 hours, and can't fall on approved time off.
- Time off is requested in whole days; only weekdays count against PTO. PTO, unpaid and other leave need **14 days' notice**; sick leave can start today (or be recorded up to 7 days back). Requests can't exceed the remaining PTO balance (allowance minus approved and pending days). Approving leave also blocks the person's online booking for those days.
- Nobody approves their own time off or timesheet.
- Hours = clock-out − clock-in − unpaid break. Over 40 hours in a week counts as overtime. An overnight entry counts toward the day it started.
- Approving a week locks its entries; managers can correct entries in unapproved weeks, and every correction is in the audit log with the old values.

## Browser tests (Playwright)

```bash
createdb mini_emr_e2e
export DATABASE_URL=postgresql://localhost:5432/mini_emr_e2e
npx prisma migrate deploy && npm run db:seed   # tests change data: reseed before each run
npm run build
npx playwright install chromium                # first time only
npm run test:e2e
```

The tests cover booking, forms, check-in, caregiver switching, Spanish, signing and amending notes, the review queue, role restrictions, account lockout, dragging tasks on the board, time-off rules, the time clock, shift building, timesheet approval and export, and the landing page, and run axe accessibility checks (WCAG 2.2 AA, serious and critical issues fail the test). CI runs them on every push.

## Monitoring and operations

- **Uptime**: point any monitor at `GET /api/health` (200 = up, 503 = database unreachable). `.github/workflows/uptime.yml` is a free fallback: set the repository variable `HEALTHCHECK_URL` and GitHub emails you when it fails.
- **Errors**: set `SENTRY_DSN`. Every server error is also logged as one JSON line (`{"level":"error","event":"request_error",…}`), ready for any log service.
- **Scheduled jobs** (`vercel.json`, or cron on your server, each with `Authorization: Bearer $CRON_SECRET`): reminders, payment plans, maintenance.
- **Integration status**: Admin → Settings shows which optional services are configured.
- **Compliance**: see [docs/COMPLIANCE.md](docs/COMPLIANCE.md) for BAAs, the go-live checklist and breach response.

## Development Notes

- **Next.js 16** uses `proxy.ts` instead of `middleware.ts` (the `middleware` file convention is deprecated in this version)
- **Turbopack** config includes `root: __dirname` to prevent it from scanning parent directories with lockfiles
- **`prisma.config.ts`** disables Prisma's automatic `.env` loading, so it imports `dotenv/config` itself
- **Dark mode** — colors use shadcn theme tokens (`bg-card`, `text-muted-foreground`, …); avoid raw `gray-*`/`white` classes in new UI
- **Changing a Prisma enum**: `prisma migrate dev` won't run non-interactively when it shows a warning. Generate the SQL with `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/<timestamp>_name/migration.sql`, then run `npx prisma migrate deploy`.
- **shadcn/ui v4** (Base UI) has slightly different APIs than the shadcn docs suggest: `Select` uses `null` (not `undefined`) as the controlled-but-empty value; `Button` has no `asChild`
