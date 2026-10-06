# Changelog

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
