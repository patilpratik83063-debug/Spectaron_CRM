# Vistaleads.in: web app (MVP)

"Your team keeps calling. The CRM fills itself." This is the web CRM from `AI Sales CRM – MVP PRD.md`.

```
web/        React 19 + Vite + TypeScript + Tailwind v4 (shadcn-style components)
supabase/   Postgres schema, Row Level Security, RPCs, storage bucket, pgTAP RLS tests
```

## Run it

```bash
cd web
npm install
npm run dev          # http://localhost:5173
```

With no env vars set, the app runs in **demo mode**. Data lives in localStorage and is seeded with a Pune travel agency (4 reps, about 350 calls over 2 weeks, with Marathi, Hindi, Hinglish and English transcripts). On the sign-in screen, pick Owner, Manager or Rep. You can switch roles from the yellow "Demo" chip in the top bar.

Click **Simulate a rep call** to run the whole flow. A recording is "uploaded" from a rep's phone, moves through processing, and becomes a transcript plus AI fields. The lead is then upserted by phone, its stage advances, a follow-up task is created, the usage ledger is updated, and a push-style toast appears.

## Connect Supabase

1. Create a Supabase project. Enable **Phone** auth (SMS provider such as MSG91 or Twilio) and **Google** auth.
2. Apply the migrations: `supabase db push`, or paste `supabase/migrations/*.sql` into the SQL editor in order.
3. Run the RLS tests: `supabase test db`. They check that org A can't read org B, reps see only their own leads, and invites above paid seats are blocked.
4. Run `cp web/.env.example web/.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

The same UI then works against Postgres. Sign-in uses OTP or Google. A new user creates an organization through the `create_organization` RPC, which starts a 14-day trial, or joins one through `join_organization` using an invite code, with a seat check.

## PRD coverage (web)

| PRD | Where |
| --- | --- |
| A1–A4 sign-up, org, invites, roles, seat limit | `pages/Auth.tsx`, `pages/Team.tsx`, RLS + `enforce_invite_seats` trigger |
| C3/C5 AI fields, lead upsert, follow-up task | `store/app.tsx` (`processCall`; demo stand-in for the worker) |
| D1 leads table and filters, D4 create/assign/merge, D5 CSV | `pages/Leads.tsx`, `lib/csv.ts` |
| D2 Kanban with editable stages | `pages/Pipeline.tsx` |
| D3 timeline: calls, editable AI fields, transcript, audio, notes, WhatsApp | `pages/LeadDetail.tsx` |
| Field edits stored for accuracy | `field_edits` table, shown on the dashboard |
| D6 dashboard and leaderboard, device sync alerts | `pages/Dashboard.tsx` |
| D7 8 pm owner digest | `pages/Digest.tsx` (`buildDigest`) |
| D8 knowledge base (price ranges are the AI's hard limit) | `pages/Knowledge.tsx` |
| C8 transcript search (P1) | `pages/Calls.tsx` (GIN `tsvector` index in SQL) |
| E1–E6 AI Receptionist: forwarding codes, do-not-answer list, minutes | `pages/Receptionist.tsx` |
| F1–F3 plans, seats, trial, fair-use meter | `pages/Billing.tsx` |
| F4 internal admin: tenants, cost, margin, failed jobs | `pages/Admin.tsx` |
| Security and DPDP: RLS, audit log, retention, personal numbers, data export | `supabase/migrations`, `pages/Settings.tsx` |

## Not in this repo yet (separate services in the PRD)

- **Android app** (Kotlin): recorder-folder scan, call-log matching, Opus upload. It writes `calls` rows and files to the `call-audio` bucket at `<org_id>/<call_id>.opus`.
- **AI worker** (FastAPI + Redis): picks up `calls.status = 'uploaded'`, runs VAD → ASR → DeepSeek JSON, then writes `transcripts`, `call_insights`, `usage_ledger`, the lead upsert and tasks. It uses the service-role key.
- **Edge functions**: `razorpay-create-subscription` (Billing calls it in Supabase mode), the Razorpay webhook that updates `subscriptions`, `organizations.plan` and `seats`, the 8 pm digest cron and the audio-retention purge.
- **LiveKit receptionist agent** (weeks 9–11).
- UI language switch (A5), lead-source webhooks (D9) and Google Sheets sync (D10).

## Billing API (Razorpay)

`server/index.mjs` is a zero-dependency Node service behind nginx at `/api` (pm2 process `spectraon-crm-api` on the VPS).

- Prices are computed on the server. The browser can't change the amount.
- Flow: `POST /api/billing/order` → Razorpay Checkout → `POST /api/billing/verify`. Verify does an HMAC signature check, matches the order and payment, captures the payment and returns a GST receipt.
- `POST /api/billing/webhook` records `payment.captured` when `RAZORPAY_WEBHOOK_SECRET` is set.
- The Razorpay account caps a single payment at ₹50,000 (`RAZORPAY_MAX_ORDER_INR`). Bigger annual plans are steered to monthly billing or to an invoice.
- Secrets live only in `/etc/spectraon-crm/api.env` on the server (mode 600) and in `server/.env` locally. Both are gitignored. Razorpay restricts API calls to whitelisted IPs, so orders work from the VPS, not from a laptop.
- With `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set, verified payments are written to `payments`, `subscriptions` and `organizations`.

## Auth

With Supabase configured, people can sign in with Google, email and password (sign-up, forgot and reset at `/reset-password`), or mobile OTP. The demo stays reachable through "Explore the live demo".

## Database

`supabase/setup.sql` contains every migration in one file. Paste it into Supabase → SQL Editor → Run.

It has been checked on Postgres 16 with Supabase stubs: 17 tables, RLS on all of them, 43 policies, and 28 security checks pass. The checks cover tenant isolation, rep scoping, billing protection, no fake payments, seat limits and anonymous access.

## Deploy

`bash deploy/deploy.sh` builds the web app, uploads a new version (atomic switch, keeps 5), ships the API, reloads pm2 and nginx.
