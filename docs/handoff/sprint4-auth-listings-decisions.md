# Sprint 4 Handoff — Sponsor Auth & Postgres Listings: Decisions and Next Steps

Author: Ryan Lindsay
Date: 2026-12-08
Sprint 4, Topic 1

## Client story recap

PREIshare sponsors needed a secure way to sign in and to manage real property listings stored in PostgreSQL instead of mock data in the browser, without secret keys ever shipping to the browser (`docs/requirements/sponsor-auth-and-listings-brief.md`).

## Delivered vs request

| Request (brief goal) | Delivered | Status | Evidence |
| --- | --- | --- | --- |
| Sponsors register and log in (email + password) | `/auth/signup` and `/auth/login` using Supabase Auth; header shows the signed-in sponsor and a Sign out button | Delivered — sign-in and sign-out verified on Production; sign-up verified locally (see limitations) | Checklist AU1–AU6 |
| Dashboard requires a valid session | The `/dashboard` layout route checks the session on the server before any page loads and redirects to `/auth/login`; every dashboard page, including listings, inherits it | Delivered | AU1, AU4 |
| Listings stored in Postgres, not mock arrays | `public.property_listings` table in Supabase; `/dashboard/listings` and `/dashboard/listings/new` read and write it through server functions | Delivered | LI1–LI6, DB1 |
| Sponsors see only their own listings (RLS) | RLS enabled with own-row SELECT / INSERT / UPDATE / DELETE policies on `auth.uid()`; no public read | Delivered | DB2–DB4, RL1 (second sponsor saw none of the first's listings), RL2 |
| Secrets separated; service-role never in the browser | Only the public URL and publishable key are used (`VITE_` names); the service-role key is not used by the app and is not stored in Vercel; `.env.example` has placeholders only | Delivered | SE1–SE7 |

Source of every status: `docs/verification/sprint4-auth-listings-checklist.md` (overall PASS).

## Architecture decisions

- **Supabase for auth and Postgres.** One managed service for sign-in and the database. Sessions live in Supabase cookies (`@supabase/ssr`) so both the browser and the TanStack Start server can read them.
- **Two Supabase clients.** `src/lib/supabase/client.ts` (browser) is used only for sign-in and sign-up forms. `src/lib/supabase/server.ts` (server-only) reads the request's cookies and is imported only by `src/lib/auth/session.ts` and `src/server/listings.ts`. Both use the public URL and anon/publishable key, so every query runs as the signed-in sponsor and RLS applies.
- **The service-role key is never used and must never ship to the browser.** It bypasses RLS. It is documented in `.env.example` as server-only with no `VITE_` prefix only so nobody adds it under a public name later (`docs/setup/supabase-env-checklist.md`).
- **Session checks on the server.** `getAuthenticatedUser` calls `supabase.auth.getUser()`, which verifies the token with Supabase instead of trusting the cookie. The dashboard layout's `beforeLoad` uses it, so the browser cannot fake being logged in.
- **Listings data model** (`docs/data-model/property-listings-schema.md`): `owner_id` is required, references `auth.users`, and defaults to `auth.uid()`. Property types and statuses reuse the Sprint 2 spellings and are enforced by `CHECK` constraints and by the shared validator in `src/lib/listings/schema.ts`.
- **Server functions own all listing reads and writes** (`listMyListings`, `createListing`, `updateListing`). Each checks the session, validates input, takes the owner from the session (never from the form), and returns safe messages instead of database errors.
- **Fail safe when unconfigured.** Without Supabase env values the app treats everyone as signed out and the login page explains the setup gap, instead of crashing.

## How to run locally

1. `npm install`
2. Copy the template: `cp .env.example .env.local`. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Supabase → Project Settings → API. Leave `SUPABASE_SERVICE_ROLE_KEY` empty. Never commit `.env.local`; it is git-ignored.
3. If the database is new, run `supabase/migrations/20250321000000_property_listings.sql` in the Supabase SQL Editor (steps in `docs/data-model/rls-policy-review.md`).
4. `npm run dev`, then open http://localhost:3000/auth/signup.
5. Deployed site: the same two `VITE_` variables must be set in Vercel for **Production and Preview** (not only Development), followed by a redeploy (`docs/setup/supabase-env-checklist.md` §6).

## Known limitations

From `docs/verification/sprint4-auth-listings-checklist.md`:

- **Sign-up on Production not run by a person yet** (AU5). It passed in a local browser test; the Production test accounts were created in the Supabase dashboard. One real sign-up through `/auth/signup` should be tried.
- **"Confirm email" setting.** Decide whether sponsors must confirm their email before signing in. The sign-up page already handles both cases.
- **Cross-user writes were proven at the database level** (RL2), not through the Production UI, which has no way to attempt them.
- **No edit or delete UI.** `updateListing` exists and the DELETE policy is in place, but there is no edit page or delete button yet.
- **Any sponsor can set any status,** including `active`; there is no approval step.
- **Other dashboard pages are still mock.** Home, Portfolio, Deals, and Profile still show `MOCK_*` sample data (labeled on screen); only Listings is live.
- **Housekeeping:** the database password was shared in an AI chat during setup and should be reset; the two QA accounts and the "QA Test" listing should be removed before real sponsors use the site.

## Recommended next sprint work

Each option builds on the auth and listings that now exist; none replaces them.

1. **Richer listing fields + edit/delete.** Add an edit page on top of `updateListing`, a delete action using the existing policy, and the Sprint 2 financial details (minimum investment, target raise) as new columns with matching `CHECK`s and validator rules.
2. **Approvals workflow.** Restrict sponsors to `draft` / `in_review`, add a reviewer role that moves listings to `active`, and add a narrow RLS policy so investors can read only `active` / `under_contract` listings. This would let the mock Deals page show real deals.
3. **pgvector property search.** Store an embedding per listing (title + description + location) in a `vector` column, keep it in sync on create/update in the server functions, and add a sponsor-scoped similarity search that still runs under RLS.
4. **CI.** Run `npm run typecheck` and `npm run build` on every pull request.

## Open questions for stakeholders

- Must sponsors confirm their email before their first sign-in?
- Who approves a listing before investors can see it, and should sponsors be allowed to set `active` themselves until then?
- Which of the three next-sprint options matters most for the next demo?

## Source artifacts

- `docs/requirements/sponsor-auth-and-listings-brief.md`
- `docs/verification/sprint4-auth-listings-checklist.md`
- `docs/data-model/property-listings-schema.md`
- `docs/setup/supabase-env-checklist.md`
- Also: `docs/data-model/rls-policy-review.md`, `supabase/migrations/20250321000000_property_listings.sql`
