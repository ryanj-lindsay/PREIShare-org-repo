# Security Verification Checklist — Sponsor Auth, RLS & Properties (Sprint 4, Topic 2)

**Tester:** Ryan Lindsay, with an AI coding agent driving the browser and database checks
**Date:** 2026-12-08
**Environment:** Production — https://vercel-app-psi-rouge.vercel.app (Vercel, built from `main`), Supabase project `PREIShare`
**Accounts:** Sponsor A and Sponsor B test accounts (created by Ryan with "Auto Confirm User"; passwords typed only by Ryan and recorded nowhere)
**Contracts checked:** `docs/sponsor-auth-requirements.md`, `docs/data-model-and-rls-matrix.md`, `docs/env-var-checklist.md`

Status key: **PASS** = observed working; **FAIL** = observed broken; **NOT RUN** = not tested, with the reason.

## 1. Database and RLS (Supabase)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| DB1 | `20250321000000_sponsors_properties_rls.sql` applied | PASS | Run in the Supabase SQL Editor: "Success. No rows returned." |
| DB2 | RLS enabled on `sponsors` and `properties` | PASS | `relrowsecurity = true` for both |
| DB3 | Policies match the matrix | PASS | `properties`: DELETE, INSERT, SELECT, UPDATE; `sponsors`: INSERT, SELECT, UPDATE — all `authenticated` only |
| DB4 | Logged-out role has no access | PASS | `has_table_privilege('anon', …, 'select') = false` for both tables |
| DB5 | Every account has a sponsor row (sign-up trigger + backfill) | PASS | Trigger `on_auth_user_created_create_sponsor` present; 2 auth users → 2 sponsor rows |
| DB6 | Cross-sponsor writes blocked by Postgres | PASS (local DB) | PostgreSQL 16 with a stand-in auth schema, two users: inserting for another sponsor and reassigning `sponsor_id` → "violates row-level security policy"; updating/deleting another sponsor's property → 0 rows; editing another profile → 0 rows. Not attempted on Production because the UI has no way to send those requests. |

## 2. Secret hygiene

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| SE1 | Browser client uses only public values | PASS | `src/lib/supabase.client.ts` reads only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` |
| SE2 | Service-role key never used or shipped | PASS | `git grep SERVICE_ROLE -- src`: only a comment in `src/lib/supabase.server.ts` saying there is no service-role client; key not stored in Vercel |
| SE3 | No secrets in the Production browser bundle | PASS | All 9 JavaScript files loaded by `/dashboard/properties` scanned for `service_role`, `SERVICE_ROLE`, `sb_secret_`: none |
| SE4 | No real env file or key in Git | PASS | `git ls-files` lists only `.env.example` (placeholders); `git grep` for key/JWT patterns and the project ref finds only the search patterns written in the Topic 1 checklist |
| SE5 | Server client only used on the server | PASS | `src/lib/supabase.server.ts` imported by `src/lib/auth/session.ts`, `src/server/listings.ts`, and the properties routes, where it is used only inside server functions; the production build's import protection allows it (a `.server` import reaching the browser would fail the build) |
| SE6 | No secrets in this document | PASS | Account emails, passwords, and keys are not recorded here |

## 3. Login and session

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| AU1 | Logged out, dashboard routes are blocked | PASS | `/dashboard/properties/new` → `/login?redirect=%2Fdashboard%2Fproperties%2Fnew` |
| AU2 | Successful login lands on the dashboard | PASS | Sponsor A and Sponsor B each signed in (by Ryan); header shows the signed-in email and Sign out |
| AU3 | Failed login shows a readable error and stays on `/login` | PASS | Ryan entered a wrong password for Sponsor A on Production: an error appeared. See fix F1. |
| AU4 | Sign out clears the session | PASS | Sponsor B → Sign out → `/login`, Supabase auth cookie gone; revisiting `/dashboard/properties/new` redirected to `/login` |
| AU5 | Old `/auth/login` links still work | PASS | `/auth/login?redirect=/dashboard/properties` answers with a redirect to `/login` |

## 4. Property list (`/dashboard/properties`)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| PL1 | Empty state for a sponsor with no properties | PASS | Sponsor B before creating: "No properties yet" with an "Add a property" button |
| PL2 | List shows only the signed-in sponsor's rows | PASS | Sponsor B sees exactly their 1 property |
| PL3 | Persists after reload | PASS | Reloaded `/dashboard/properties` as Sponsor B: card still present |

## 5. Property create (`/dashboard/properties/new`)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| PC1 | Invalid form is rejected and nothing is saved | PASS | Empty submit: alert "Please fix the highlighted fields.", 5 fields marked invalid, stayed on the form |
| PC2 | Valid property saves and returns to the list | PASS | Sponsor B created "QA Test - Boise Office Building" (9 Main St, Boise, ID 83702, Commercial, 12 units, Stabilized) → back on the list with the new card |
| PC3 | New row is owned by the creator | PASS | SQL join: Sponsor B — 1 property ("QA Test - Boise Office Building", stabilized, 12 units); Sponsor A — 0 |
| PC4 | Owner can't be chosen by the client | PASS (code + local DB) | `createProperty` sets `sponsor_id` from the verified session; the form has no owner field; the INSERT `WITH CHECK` rejects other owners (DB6) |

## 6. Cross-sponsor access (two users)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| XS1 | Sponsor A cannot see Sponsor B's property | PASS | Signed in as Sponsor A on Production: `/dashboard/properties` shows "No properties yet", 0 cards; "Boise Office" not on the page |
| XS2 | Sponsor B cannot see Sponsor A's listing (Topic 1 table) | PASS | Earlier today, per `docs/verification/sprint4-auth-listings-checklist.md` RL1 |
| XS3 | Reading another sponsor's property by guessing its id | PASS (local DB) | Query by the other sponsor's row returned 0 rows (DB6); the app has no "view by id" page to try on Production |

## Gaps found and fixes

| ID | Gap | Fix | Re-test |
| --- | --- | --- | --- |
| F1 | Failed sign-in showed Supabase's raw error text; Ryan asked for a plain "invalid email or password" style message | `src/routes/login.tsx` now maps `invalid_credentials` to "Incorrect email or password." for both a wrong email and a wrong password, plus messages for unconfirmed email and rate limits | PASS locally (unknown email and wrong password both show the same message). Production re-check with a wrong password: to be done by Ryan after this deploy. |
| F2 | Production build rejected the browser client import (`*.client.*` files are browser-only in TanStack Start) | Sign-in/sign-up calls wrapped in `createClientOnlyFn` | PASS — build succeeds; login works on Production |

## Residual risks

- Sign-up shows Supabase's message when an email is already registered, which reveals that the account exists. Turning "Confirm email" on in Supabase makes sign-up answer the same way either way.
- Cross-sponsor *writes* were proven at the database level, not through the Production UI.
- Two QA accounts and their QA rows remain in the database until cleaned up.
- The database password was shared in an AI chat during setup and should be reset.

## Stakeholder verdict

**Ready** for a sponsor demo of sign-in and protected properties. Sponsors sign in, see and create only their own properties, and logged-out visitors are blocked. Row-level security is on with ownership-scoped policies, proven with two real accounts on Production and with blocked cross-sponsor writes in a local database test. No secret key exists in the client bundle or the repository. Before real sponsors use it: re-check F1 on Production, clean up the QA data, and decide on "Confirm email".
