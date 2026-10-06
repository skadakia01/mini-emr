# Changelog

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
