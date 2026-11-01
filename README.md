# Cevil — Digital Governance, Public Engagement & Field Operations

Cevil is a production-oriented platform for a Local Government Chairman and their administration. It combines a **public portal**
(residents) with a **private command centre** (Chairman, Chief of Staff, ward managers, field officers, contractors, information
officers). Both experiences share approved data only; all authorisation is enforced on the server.

## Stack

- Next.js 16 (App Router, React 19, TypeScript strict) + Tailwind CSS 4
- PostgreSQL with Drizzle ORM (`src/db/schema.ts`), `drizzle-kit push` for schema application
- Session-cookie authentication (scrypt password hashing, hashed session tokens, 7-day expiry, revocation)
- Dexie/IndexedDB offline queue for field reports, custom service worker + PWA manifest
- Lucide icons; custom SVG operational map and charts (no external map tiles required)

## Roles and scope

| Role | Scope |
| --- | --- |
| Chairman | Whole LGA, approvals, publication, team, audit, settings |
| Chief of Staff | LGA-wide coordination; no team/audit privileges |
| Ward Manager | Only explicitly assigned wards (projects, reports, complaints, tasks) |
| Field Officer | Own reports and own tasks; mobile-first workspace |
| Contractor / Supervisor | Only projects explicitly assigned to them |
| Public Information Officer | Drafting/publishing approved public content |

Permissions live in `src/lib/rbac.ts`; territory scope in `src/lib/scope.ts`; guards in `src/lib/auth.ts`.
Every page/action re-checks the session and scope — hiding a button is never the control.

## Local setup

```bash
npm install
npx drizzle-kit push
npm run dev
```

Environment variables (`.env`):

| Key | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `MEDIA_SIGNING_SECRET` | Secret for signing private media access |
| R2_ACCOUNT_ID	|Cloudflare account ID|
|R2_ACCESS_KEY_ID|	R2 access key|
|R2_SECRET_ACCESS_KEY|	R2 secret key|
|R2_BUCKET_NAME	|Private media bucket name |
|R2_REGION	R2 region| normally auto|
|R2_ENDPOINT |	Optional custom R2 endpoint |

## Key routes

Public: `/`, `/about`, `/announcements`, `/projects`, `/wards`, `/services`, `/report-issue`, `/track-report`, `/events`,
`/gallery`, `/surveys`, `/privacy`, `/contact`, `/offline`.

Private: `/login`, `/app/dashboard`, `/app/projects`, `/app/field-reports`, `/app/field-reports/new`, `/app/inspections`,
`/app/issues`, `/app/complaints`, `/app/tasks`, `/app/instructions`, `/app/correspondence`, `/app/calendar`,
`/app/announcements`, `/app/wards`, `/app/team`, `/app/reports`, `/app/notifications`, `/app/audit-logs`, `/app/settings`.

API: `/api/health`, `/api/field-reports` (idempotent sync), `/api/complaints`, `/api/complaints/track`,
`/api/surveys/[slug]/respond`, `/api/export?type=projects|field-reports|complaints|tasks`, `/api/media/[id]`.

## Offline field reporting

- Field officers capture photographs (client-side compression), short videos, notes and optional GPS.
- Reports are written to IndexedDB (`cevil-offline`) before any network call and marked
  `Saved on this device → Waiting to sync → Uploading → Received by the server / Failed`.
- The server is the source of truth: a report is only shown as received after `POST /api/field-reports` returns success.
  Each report carries a client UUID used as a unique idempotency key, so retries cannot duplicate records.
- Manual **Sync now** and per-report retry are provided; unsynced data can be exported as JSON.
- Queued reports are lost if browser site data is cleared — this is stated in the UI.
- The service worker caches public shell assets only. `/app`, `/login` and all `/api` responses are never cached.

## Security notes

- Server-side permission checks (`requirePermission`, `requireChairman`) and SQL scope filters.
- Public submissions and authentication are rate limited (database-backed buckets).
- Complaints use unguessable tracking keys compared with `timingSafeEqual`; a reference alone reveals nothing.
- Private media is stored with a `private` visibility and served through `/api/media/[id]` with a session scope check or a
  short-lived HMAC-signed URL. Storage keys are never exposed.
- Sensitive actions (publication, review decisions, privilege changes, exports) are written to the append-only audit log.
- Passwords are never hard-coded for production; the reset flow issues a one-time temporary credential shown to the Chairman.

## Production hardening checklist

1. Confirm institutional branding, public contact details and verified council records before official launch.
2. Rotate `MEDIA_SIGNING_SECRET`; move media to private object storage with 10-minute signed URLs (the schema keeps
   `storageKey` separate from access control, so a storage driver can replace the base64 column).
3. Configure backups (daily `pg_dump` plus off-site retention) and test restore.
4. Put the app behind TLS with security headers (CSP, HSTS, `X-Content-Type-Options` already set for media).
5. Configure an email provider if external notifications are required (`notifications` settings key); in-app notifications
   work without any third-party credentials.
6. Import verified ward data and, if boundaries are required, add a Leaflet/OSM layer with attribution and cached
   list fallback. The current operational map intentionally plots configured points only.
7. Set data-retention periods and a citizen-data deletion procedure.

## Verification performed

`npx next typegen`, `npm exec tsc --noEmit`, `npm run build` and the platform health check (`/api/health`) pass.
Manual smoke checks: public homepage/projects/wards/announcements/gallery/surveys, complaint submission and tracking,
role-scoped command centre pages, report review and audit logging.

## Out of scope by design

No revenue collection, taxation, accounting, payments, shops/marketplace or inventory modules exist in Cevil.
