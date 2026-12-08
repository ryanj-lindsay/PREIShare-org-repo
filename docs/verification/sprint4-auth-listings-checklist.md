# Sprint 4 Verification — Sponsor Auth & Postgres Listings

**Tester:** Ryan Lindsay, with an AI coding agent driving the browser checks
**Date:** 2026-12-08
**Environment:** Production — https://vercel-app-psi-rouge.vercel.app (Vercel, built from `main`), Supabase project `PREIShare`
**Test accounts:** User A = sponsor A test account, User B = sponsor B test account (both created by Ryan in Supabase → Authentication → Users with "Auto Confirm User"; passwords entered by Ryan, not recorded anywhere)
**Source of truth:** `docs/requirements/sponsor-auth-and-listings-brief.md`, `docs/data-model/rls-policy-review.md`, `docs/setup/supabase-env-checklist.md`

**Overall sign-off: PASS** (all critical rows pass; follow-ups listed at the end)

## 1. Database schema and RLS

| ID | Check | Result | Evidence |
| --- | --- | --- | --- |
| DB1 | `property_listings` migration applied to Supabase | PASS | `supabase/migrations/20250321000000_property_listings.sql` run in the SQL Editor: "Success. No rows returned." |
| DB2 | RLS enabled on `property_listings` | PASS | Catalog query: `relrowsecurity = true` |
| DB3 | Four sponsor policies exist (SELECT, INSERT, UPDATE, DELETE), `authenticated` only | PASS | `pg_policies`: 4 rows — DELETE, INSERT, SELECT, UPDATE, all `authenticated` |
| DB4 | Logged-out role cannot read the table | PASS | `has_table_privilege('anon', 'public.property_listings', 'select') = false` |

## 2. Authentication and protected routes

| ID | Check | Result | Evidence |
| --- | --- | --- | --- |
| AU1 | Logged out, `/dashboard` pages redirect to `/auth/login` | PASS | `/dashboard/listings` → `/auth/login?redirect=%2Fdashboard%2Flistings` |
| AU2 | Sponsor can sign in at `/auth/login` and reach the dashboard | PASS | User A signed in; header shows User A's email and a Sign out button |
| AU3 | Sign out clears the session and returns to login | PASS | After Sign out: on `/auth/login`, Supabase auth cookie gone |
| AU4 | After sign-out the dashboard is blocked again | PASS | `/dashboard/listings` → redirected to login; listing not shown |
| AU5 | Sign-up page creates an account | PASS (local) / not run on Production | Verified end to end in a local browser test against a Supabase stand-in. On Production the two accounts were created in the Supabase dashboard instead, because the agent does not type passwords. A real sign-up through `/auth/signup` should be tried once by a person. |
| AU6 | Unconfigured Supabase fails safely | PASS | Before the Vercel env values were set for Production, the login page showed "Supabase is not configured…" and `/dashboard` redirected to login; no crash |

## 3. Listings create and read (Postgres)

| ID | Check | Result | Evidence |
| --- | --- | --- | --- |
| LI1 | Listings page loads from Postgres with an empty state | PASS | User A, before creating: "No properties yet" |
| LI2 | Empty form submit is rejected with visible errors | PASS | Alert "Please fix the highlighted fields."; 6 fields marked `aria-invalid` |
| LI3 | Valid listing saves and returns to the list | PASS | "QA Test - Maple Street Duplex", 12 Maple St, Provo, UT 84601, Multi-family, $350,000 → back on `/dashboard/listings` with the new card |
| LI4 | Listing persists after a page reload | PASS | Reloaded `/dashboard/listings`: card still shown |
| LI5 | Row is in Postgres and owned by the creator | PASS | SQL join of `auth.users` and `property_listings`: User A — 1 listing ("QA Test - Maple Street Duplex", draft, $350000); User B — 0 |
| LI6 | Input normalized on save | PASS | State typed "ut" saved as "UT"; price "350,000" saved as 350000; status defaulted to draft |

## 4. Second-user RLS isolation

| ID | Check | Result | Evidence |
| --- | --- | --- | --- |
| RL1 | User B cannot see User A's listing | PASS | Signed in as User B (header shows User B's email): `/dashboard/listings` shows "No properties yet", 0 cards, "Maple Street Duplex" not on the page. Confirmed by Ryan and by the agent's page check. |
| RL2 | Cross-user write protections | PASS (local DB test) | On PostgreSQL 16 with a stand-in auth schema (`docs/data-model/rls-policy-review.md`): inserting for another user, reassigning `owner_id`, and updating/deleting another user's row were all blocked. Not repeated on Production: the app has no UI that can attempt it, and the server code always sets the owner from the session. |

## 5. Secret hygiene

| ID | Check | Result | Evidence |
| --- | --- | --- | --- |
| SE1 | No real `.env` tracked by Git | PASS | `git ls-files` lists only `.env.example`; `git check-ignore` matches `.env` (`.gitignore:7`) and `.env.local` (`.gitignore:8`) |
| SE2 | `.env.example` has placeholders only | PASS | `your-project-ref`, `your-anon-or-publishable-key`, `your-service-role-key` |
| SE3 | No real keys or project values in tracked files | PASS | `git grep` for `sb_secret_`, `sb_publishable_<chars>`, `eyJhbGciOi`, the project ref: no matches |
| SE4 | Service-role key not in source | PASS | `git grep SERVICE_ROLE -- src`: no matches; the app never uses it |
| SE5 | No secret in the browser bundle | PASS | Every JavaScript file the Production page loaded (8 files) scanned for `service_role`, `SERVICE_ROLE`, `sb_secret_`: none found |
| SE6 | Server client only imported by server code | PASS | `src/lib/supabase/server.ts` is imported only by `src/lib/auth/session.ts` and `src/server/listings.ts` |
| SE7 | Vercel env scoping | PASS (after fix) | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` were first saved for Development only, so Production had none (see AU6). Re-scoped to Production and Preview and redeployed. No service-role key is stored in Vercel. |

## Issues found and fixed during verification

| Issue | Fix | Re-test |
| --- | --- | --- |
| Production login showed "Supabase is not configured" | Vercel env values re-scoped from Development to Production + Preview, then redeployed | AU2–LI6 pass |

## Follow-ups for the handoff

- Try one real sign-up through `/auth/signup` on Production (AU5), and decide whether to turn "Confirm email" back on before real sponsors use it.
- The Supabase database password was shared in an AI chat during setup; reset it in Project Settings → Database.
- Delete or keep the two QA accounts and the "QA Test" listing before any demo with real sponsors.
- Cross-user write attempts (RL2) were proven at the database level, not through the Production UI.
