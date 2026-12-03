# Running Mini EMR in production: HIPAA checklist

This app stores protected health information (PHI). Software alone can't make you HIPAA compliant:
compliance is how you host it, who you sign agreements with, and how your practice operates.
This page lists what the code already does and what you need to do. It is not legal advice; have
your compliance officer or counsel review it.

## 1. Sign a Business Associate Agreement (BAA) with every vendor that touches PHI

A BAA is a contract in which a vendor promises to protect PHI. Without one, you can't send that
vendor PHI. Plans and terms change, so **confirm with each vendor before going live** and keep the
signed BAAs on file.

| Service | Used for | Touches PHI? | What to do |
|---|---|---|---|
| Hosting (AWS, Google Cloud, Azure, or a VM provider) | App, database, backups | Yes | Sign the provider's BAA and use only the services it covers. |
| Vercel (if you deploy there) | App hosting | Yes | A BAA is only available on certain plans. Confirm before putting PHI on it, or self-host with `docker-compose.prod.yml` on a BAA-covered cloud. |
| Managed Postgres (Neon, Supabase, RDS…) | Database | Yes | Sign the BAA; enable encryption at rest and automated backups. |
| S3 / R2 / MinIO (`S3_*`) | Document files | Yes | Sign the BAA, block public access, turn on default encryption and versioning. |
| Resend (`RESEND_API_KEY`) | Email | Limited (names, visit times) | Ask the vendor about a BAA, or switch to an email provider that signs one. Emails never include clinical details. |
| Twilio (`TWILIO_*`) | Text messages | Limited (phone numbers) | Sign Twilio's BAA. Texts never include clinical details. |
| Sentry (`SENTRY_DSN`) | Error tracking | Should not | Reports are scrubbed (route template, error type and stack only), but sign a BAA if your plan offers one, or self-host GlitchTip. |
| Upstash (`UPSTASH_*`) | Rate limiting | No (counters keyed by IP / id) | Optional. Without it, rate limits live in your own Postgres. |
| Stripe (`STRIPE_*`) | Card payments | No clinical data | Payment processing generally falls under HIPAA's payment exemption; statements sent to Stripe carry only an invoice number and amount. |
| Push services (Apple, Google, Mozilla) | Notifications | No | Payloads are generic ("You have a new message"); no BAA needed. |
| Your OIDC provider (`OIDC_*`) | Staff sign-in | No PHI | Turn on MFA in the provider. |
| WebRTC TURN relay (coturn) | Video visits | Encrypted media only | Run it yourself (included in `docker-compose.prod.yml`); the relay can't decrypt calls. |

## 2. What the application already does

- **Access control**: least-privilege roles (Admin, Clinician, Nurse, Front desk, Biller, Practice manager), checked on the server for every request.
- **Authentication**: hashed passwords, staff 2FA (can be required practice-wide), optional single sign-on, account lockout after 5 failed attempts, rate limits shared across servers, automatic sign-out after inactivity (staff: set in Settings; patients: 30 minutes).
- **Audit controls**: every sign-in, chart view, document view and change is logged in a tamper-evident hash chain (Admin → Audit log → Verify). Patients can see who opened their chart.
- **Integrity**: signed clinical notes are locked; corrections are amendments. Form signatures are stored as PDFs with time and IP.
- **Transmission security**: HTTPS with HSTS, strict security headers, encrypted peer-to-peer video.
- **Encryption at rest**: 2FA secrets and backups are encrypted with `ENCRYPTION_KEY`. Turn on disk / database / bucket encryption at your provider for everything else.
- **Uploads**: file type checked from the bytes, optional ClamAV scan (refused when the scanner is down), served with a sandboxed policy so a bad file can't run scripts.
- **Minimum necessary in notifications**: email, text and push never contain diagnoses, results or medication names.
- **Retention**: `/api/cron/maintenance` clears only short-lived data (rate-limit counters, video signaling, old reset tokens, long-revoked caregiver links, tasks completed over 2 years ago). Medical records, documents, billing and the audit log are never deleted automatically. See `src/lib/retention.ts`.

## 3. What your practice must do

**Before go-live**
- [ ] Signed BAAs for every "Yes" row above, filed where you can find them.
- [ ] A written **security risk assessment** (the HHS SRA Tool is free) and a plan for each risk found.
- [ ] `ENCRYPTION_KEY`, database password and backups stored in a password manager. Backups can't be opened without the key.
- [ ] Test a restore from backup (Admin → Backups) into a non-production copy.
- [ ] Turn on "Require two-factor authentication" (Admin → Settings), or `SSO_REQUIRED=true` with MFA enforced at your identity provider.
- [ ] Set up an uptime monitor on `/api/health` and error alerts (`SENTRY_DSN`).
- [ ] Have the intake and consent form wording (`src/config/forms.ts`) reviewed for your state. Get any translation done by a qualified medical translator.
- [ ] Publish your Notice of Privacy Practices and link it from the landing page.

**Ongoing**
- [ ] Review the audit log regularly; run "Verify integrity" monthly.
- [ ] Remove access the day someone leaves (Admin → Staff → Deactivate signs them out everywhere).
- [ ] Yearly: repeat the risk assessment, review who has which role, re-confirm vendor BAAs, and do HIPAA training with all staff.
- [ ] Keep records for as long as your state requires (often 6–10 years after the last visit, longer for minors). The app never deletes them on its own.

**If something goes wrong (breach response)**
1. Contain it: deactivate affected accounts, rotate `ADMIN_SESSION_SECRET` and `NEXTAUTH_SECRET` (signs everyone out), rotate leaked API keys.
2. Use the audit log to work out which records were accessed and by whom.
3. Notify affected patients without unreasonable delay and no later than 60 days after discovery. Notify HHS, and the media too if 500 or more people in one state are affected. Follow any stricter state law.
4. Write down what happened and what you changed.
