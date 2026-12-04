# Changelog

## 4.4.0 — 2026-12-04

- **Four new staff roles**:
  - **Medical assistant**: rooming, vitals, charting, specimen collection and scheduling; no prescribing and no video visits.
  - **Lab technician**: lab orders queue, specimen collection and result entry; chart read-only; no scheduling or billing.
  - **Care coordinator**: registration, scheduling, documents, waitlist and patient messages; chart read-only.
  - **Compliance officer**: read-only charts, billing, reports and the audit log; can't change anything.
- New `lab:result` permission for collecting specimens and entering or removing lab results, so lab technicians can do that without being able to write notes.
- Video visits are now limited to Admin, Clinician and Nurse instead of everyone who can chart.
- **Bigger demo data**: 60 staff (6 per role, the demo logins plus `first.last@mini-emr.dev`) with shifts and clocked hours, and 15 more patients (password `Patient123!`) with demographics, past and upcoming visits, medications and allergies across six clinicians and both locations.
- Seed fix: Lisa is now always the second patient, so the caregiver demo still works with more patients.

## 4.3.0 — 2026-12-03

### Added
- **Enterprise landing page**: platform modules, the patient journey from booking to payment, solutions by role, a security and compliance section, integrations and standards, deployment options (managed cloud, your own cloud, enterprise), plans, an expanded FAQ and a multi-column footer. Every claim describes what the product does today (no invented customers, numbers or prices).
- **Kanban task board** for every role: To do, In progress, Waiting and Done columns with drag and drop between and within columns, a "Move to" menu for keyboard and touch users, urgent and overdue highlighting, and My board / Team board / Completed views.
- **Own availability for admins and managers** (alongside clinicians and nurses); managers can still edit anyone's.
- **Team schedule** (admins and managers): weekly grid of shifts per person and location, add/edit/delete shifts, copy last week, approved time off shown in the grid, staff notified when shifts are added.
- **My schedule** for all staff: the week's shifts, scheduled vs. worked hours, PTO balance, time-off requests and own time entries.
- **Time off and PTO**: requests need 14 days' notice (sick leave can be same-day), weekdays only, checked against a yearly PTO allowance per person; managers approve or deny with a note; approved leave blocks online booking.
- **Time clock and timesheets**: clock in/out from the top bar with unpaid breaks; managers see everyone's hours by day, scheduled vs. worked and overtime past 40 h, correct entries (audited), approve weeks (locks them) and export a payroll CSV.

### Fixed
- Secondary grey text was slightly under WCAG AA contrast on grey backgrounds (table headers, tab bars) across the app; the muted text color is now darker in light mode.
- The 4.2.0 toast-contrast fix targeted the wrong selector and had no effect; success/error toast text now meets WCAG AA.

### Upgrade notes
- Run `npx prisma migrate deploy` (new task statuses and the Shift, LeaveRequest, TimeEntry and TimesheetApproval tables). Everyone starts with 15 PTO days a year; change it under Workforce → Time off.
- Set `PRACTICE_TIMEZONE` correctly: it defines the workweek and the times shown on schedules and timesheets.

## 4.2.0 — 2026-12-03

### Added: staff
- **Signed clinical notes**: SOAP, progress, phone and procedure templates; drafts private to their author; e-signature locks the note; corrections are amendments shown under the original; optional plain-language summary shared with the patient.
- **Document review queue**: patient uploads and signed forms wait under "Needs review" on the Documents page and in the chart until someone marks them reviewed.
- **Tasks**: assign follow-ups to a person or a role with due dates and urgency; "My tasks" on the dashboard with a sidebar badge. Abnormal lab results, urgent screening answers and failed payment plans create tasks automatically.
- **Provider availability**: weekly hours per location and visit type, time off, slot length and an "online booking" switch per provider.
- **Lab orders**: order tests from the chart (common tests list, ICD-10 codes, STAT, patient instructions), mark collected, link results to orders; practice-wide Lab orders page with overdue flags.
- **Security**: staff single sign-on (OpenID Connect, `SSO_REQUIRED` option), account lockout after 5 failures for staff and patients (admins can unlock), idle sign-out with a warning (time set in Settings).

### Added: patients
- **Online booking** of open slots up to 4 weeks ahead, re-validated on the server and protected against double booking.
- **Caregiver (proxy) access**: patients or staff grant another portal account access; a "Viewing" switcher and banner; revocable at any time.
- **Online check-in** from 3 days before a visit: confirm details and insurance, sign missing forms, pay the copay (set in Settings).
- **Visit summaries** and **tests ordered** on the Health page.
- **Text messages** (Twilio) and per-patient choice of email / text / push.
- **Spanish**: navigation, dashboard, appointments, booking, check-in, the forms list and profile settings; language switch on the login page and profile. Other pages, and the legal wording of the forms themselves, are still English.
- **Intake and consent forms** signed online by typing your name; each saved as a PDF in Documents.
- **Saved cards and payment plans** (Stripe): pay in one click or split a balance into 2–12 monthly payments charged automatically.
- Accessibility: skip links, labelled navigation, Escape closes the menu, larger touch targets, higher-contrast toasts and buttons, reduced-motion support.

### Added: operations
- Rate limits shared across server instances (Postgres table, or Upstash Redis).
- Documents in S3-compatible storage (S3, R2, MinIO) with ClamAV virus scanning; ClamAV added to `docker-compose.prod.yml`.
- Structured JSON logs and Sentry error reports (scrubbed); uptime workflow; integration status in Settings.
- Playwright browser tests with axe accessibility checks, run in CI.
- Data-retention job (`/api/cron/maintenance`) and [docs/COMPLIANCE.md](docs/COMPLIANCE.md) (BAAs, go-live checklist, breach response).

### Fixed
- Dates of birth showed one day early in time zones west of UTC.
- The Patients page showed "+ New Patient" to roles that can't create patients.
- The "Join video" button and success/error toasts didn't meet WCAG text contrast.

### Upgrade notes
- Run `npx prisma migrate deploy`. Existing notes become signed by their author and existing staff uploads count as reviewed; appointment providers whose name matches a staff member are linked to them.
- New optional settings in `.env.example` (OIDC, Twilio, S3, ClamAV, Sentry, Upstash). Add `payment_intent.succeeded` to your Stripe webhook events.
- Two new daily cron jobs: `/api/cron/payment-plans` and `/api/cron/maintenance` (already in `vercel.json`).
- `npm test` now needs the database (the rate limiter lives there).

## 4.1.0 — 2026-12-03

### Added
- **Three new staff roles**: **Nurse** (full chart and video visits, no prescribing or refill decisions), **Biller** (billing, insurance and claims; read-only demographics), **Practice manager** (scheduling, reports, locations, waitlist; billing read-only). Seeded as nurse@, billing@ and manager@mini-emr.dev.
- **Patient portal redesign**: sidebar layout matching the staff console, every portal page in the menu, and a plain greeting header on the dashboard in place of the gradient banner.

### Changed
- Insurance policies are now edited by billing roles (Admin, Front desk, Biller) instead of anyone who can edit patients.
- "New patient" is hidden for roles that can't create patients.

### Upgrade notes
- Run `npx prisma migrate deploy` (adds the new `StaffRole` values). To get the new demo accounts, run `npm run db:seed` (this wipes and reseeds the database).

## 4.0.0 — 2026-10-06

### Added
- **Online card payments (Stripe Checkout)**: "Pay online" on patient statements; signed, idempotent webhook posts the payment and closes the invoice. No card data touches our servers. REST API, no SDK.
- **Electronic insurance claims**: ANSI X12 **837P (005010X222A1)** generated from invoices with ICD-10 diagnosis pointers; claim lifecycle (draft → submitted → accepted/rejected → paid/denied); download the 837 file or submit to a clearinghouse over HTTP; payer payments post to the invoice.
- **TURN relay**: coturn in Docker with short-lived per-call credentials (TURN REST API), so video connects on strict hospital/corporate networks.
- **Branded statements**: practice settings (logo, address, NPI, EIN, payment terms, footer); redesigned letter-size statement with letterhead, amount-due panel, pay-online QR code and a tear-off remittance slip; prints in light colors from dark mode.
- **Docker deployment**: production `Dockerfile`, `docker-compose.prod.yml` (Caddy HTTPS, app, Postgres 17, coturn, nightly backups), entrypoint that migrates and bootstraps the first admin.
- **Backups**: admin page to download an AES-256-GCM encrypted full backup and restore it (typed confirmation, schema-version check, atomic); backup history; nightly encrypted `pg_dump` with retention in Docker.
- **Audit upgrades**: hash-chained, tamper-evident audit log with one-click integrity verification; user agent and structured details per entry; every chart view logged; CSV export; patients can see **who accessed their record**.
- **Two-factor authentication (TOTP)** for staff: QR enrollment, replay-protected codes, admin reset, and a practice-wide "require 2FA" switch.

### Fixed
- Deleting a patient who had an insurance claim failed on a foreign-key restriction.
- Checkout surfaced a raw 500 when Stripe was misconfigured; now a clear message.
- Restoring a backup rolled back the audit log and backup history; both now survive restores.

### Upgrade notes
- New env: `ENCRYPTION_KEY` (required for 2FA and backups; back it up), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CLEARINGHOUSE_*`, `TURN_URLS`, `TURN_SECRET`; for Docker, `DOMAIN`, `POSTGRES_PASSWORD`.
- Fill in **Settings** (address, NPI, tax ID) before filing claims.

## 3.0.0 — 2026-10-06

### Added
- **Telehealth video visits**: appointments can be in person or video. Built-in 1:1 WebRTC calls, with media peer-to-peer and encrypted (no video vendor), plus signaling through our own access-checked API. Join opens 15 min before; auto-reconnects if either side reloads; optional TURN relay.
- **Push notifications** (Web Push / VAPID) for new messages, test results, refill decisions, reminders, and urgent screening alerts to clinicians. Payloads never contain health information. Works on desktop, Android, and iOS 16.4+ when installed.
- **Documents**: staff and patient uploads (PDF/PNG/JPEG/WebP, 4 MB), type verified from file bytes, served through access checks with a sandboxed CSP; every view audited.
- **Billing & insurance**: insurance policies (patient- or staff-entered), invoices with CPT fee schedule, draft → open → paid/void, payments (card/cash/check/insurance) with overpayment protection, A/R aging, printable statements, patient Billing page.
- **Multiple locations**: clinics with their own time zones; location on in-person visits; schedule filters by location or video; reminders show the location and its local time; maps link for patients.
- **Mental health screenings**: PHQ-9 and GAD-7 in the portal with standard scoring. A positive PHQ-9 item 9 shows crisis resources (988/911) immediately and escalates to clinicians (inbox + push).
- **Immunizations** with CDC CVX codes (staff entry, patient view).
- **FHIR R4 export** of the full record (Patient, Condition, AllergyIntolerance, MedicationRequest, Observation with LOINC vitals/labs, Immunization) for patients and clinicians.
- **Reports** for admins: KPIs, completed visits per week, payments per month, most common conditions.

### Security
- Upgraded Next.js 16.2.9 → 16.4.0 and next-auth → 4.24.15 (critical advisories); remaining audit findings are build-time tooling only.
- `Permissions-Policy` now allows camera/microphone for our own origin only (needed for telehealth).
- Document downloads: `sandbox` CSP, `nosniff`, `no-store`; uploads rejected unless the bytes match an allowed type.
- Serializable transaction for payments, so concurrent payments can't overpay an invoice.

### Upgrade notes
- New env: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (generate with `npx web-push generate-vapid-keys`); optional `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL`.
- Add at least one location under **Locations** after deploying.

## 2.0.0 — 2026-10-06

### Added
- **Marketing landing page** at `/` (features, roles, security, platforms, FAQ) with a pre-launch **waitlist** (admin view + CSV export). Patient sign-in moved to `/login`.
- **Installable app (PWA)**: web app manifest, app icons (any + maskable + Apple), service worker with an offline screen, install button (native prompt on Chrome/Edge/Android, Add-to-Home-Screen hint on iOS). The worker never caches health data.
- **Clinical chart**: problem list with ICD-10 codes, vitals with accessible trend charts (small multiples, normal-range bands, hover/keyboard tooltips, table view), lab results with automatic low/high/critical flags, and a patient **Overview** summary.
- **Secure messaging** between patients and the care team: staff inbox with unread filter, patient Messages tab, unread badges, email notification that never includes message content.
- **Staff console redesign**: sidebar app shell with badges, mobile drawer, ⌘K command palette (patient search + navigation), dedicated Patients page, **Schedule** (day/week agenda, provider filter, inline status).
- **Patient portal**: Health record page (printable / save as PDF), Messages, dashboard tiles, native-style **bottom tab bar** on phones.
- **Appointment reminder emails** via Vercel Cron (idempotent, practice-timezone aware).
- Product name/tagline centralized in `src/config/brand.ts`.

### Security
- Message threads are scoped to their patient; another patient's thread is a 404.
- Waitlist CSV export neutralizes spreadsheet formula injection.
- Cron endpoint requires `CRON_SECRET` (timing-safe compare).
- Service worker served `no-store` with its own strict CSP; `manifest-src`/`worker-src` added to the site CSP.

### Upgrade notes
- Patient login is now `/login` (old bookmarks to `/` land on the marketing page, which links to it).
- New env: `CRON_SECRET`, `PRACTICE_TIMEZONE`.

## 1.2.0 — 2026-10-06

### Added
- **Staff accounts with roles** (Admin, Clinician, Front desk) replacing the shared admin password; one permission matrix enforced on every route. Staff management page, per-person password reset, deactivation, and self-service password change.
- **Patient self-service**: profile page (contact details, allergies on file), change password, forgot/reset password by email (Resend), staff-initiated reset links.
- **Appointment duration and per-visit status** (scheduled / completed / no-show / cancelled), tracked per occurrence of recurring series. Today's-visits board, visit log per patient, no-show rate, and patient self-cancellation with 24h notice.
- **Server-side patient search and pagination** (multi-word, name/email/phone).
- **Allergies** with a prescribing check that requires an explicit, audited override.
- **Append-only clinical notes** (Admin/Clinician only).
- **Refill requests**: patients request, clinicians approve or deny from the dashboard.
- **Audit log viewer** with filters and pagination.
- `staff:bootstrap` script (runs on deploy) to create the first admin.

### Security
- Password change, reset, or deactivation revokes all existing sessions.
- Reset tokens are single-use, 1-hour, stored hashed; forgot-password never reveals whether an email exists.
- Staff role and status are checked against the database on every request.
- Seed refuses to run in production (it wipes all tables).

### Fixed
- Redirect loop between `/` and `/dashboard` with an invalidated session.
- Low-contrast amber text in dark mode on the prescriptions page.
- Prisma seed config moved from deprecated `package.json#prisma` to `prisma.config.ts`.

### Upgrade notes
- Set `ADMIN_EMAIL` (plus existing `ADMIN_PASSWORD`) before deploying; optional `ADMIN_NAME`, `RESEND_API_KEY`, `EMAIL_FROM`.
- All users sign in again once after upgrading.

## 1.1.0 — 2026-10-06

### Security
- Every API route and admin page now authorizes the caller (APIs were previously public).
- Admin sessions are HMAC-signed, expiring (8h) tokens; timing-safe password/signature checks.
- Patient sessions capped at 8h; login is timing-safe against email enumeration.
- Rate limiting on admin and patient login.
- Zod validation on every write; unknown fields stripped (mass-assignment fix).
- Audit log of logins, failed logins, creates, updates, deletes.
- Security headers (CSP, HSTS, frame-deny, nosniff) and `no-store` on API responses.

### Added
- Dark mode (light/dark/system) using theme tokens.
- Practice dashboard: week-ahead stats, combined schedule, recent activity.
- Patient "Add to calendar" (.ics export).
- Delete patient; loading skeletons, error and 404 pages; `/api/health`.
- Unit tests, GitHub Actions CI, Docker Compose for local Postgres.

### Fixed
- Local dev pointed at SQLite while migrations were Postgres-only.
- Geist font never applied (self-referencing CSS variable).
- Portal nav missing after login until refresh.
- Duplicate toasters; admin nav showing on the admin login page; lint errors.
