# Sprint 4, Topic 2 Handoff — Sponsor Auth, Row-Level Security & Protected Properties

Author: Ryan Lindsay
Date: 2026-12-08

## What PREIshare can do now

**Sponsors sign in and can only reach their own properties, and Postgres row-level security (RLS) enforces that.**

- A sponsor signs in at `/login` with email and password. Every `/dashboard` page checks the session on the server first; logged-out visitors are sent to `/login`.
- `/dashboard/properties` lists the signed-in sponsor's properties (buildings or land they own or manage), loaded from Postgres. `/dashboard/properties/new` adds one, owned by that sponsor automatically.
- Another sponsor cannot see, create for, edit, or delete those properties. A logged-out visitor cannot read them at all. This is enforced in the database (`sponsors` and `properties` tables with RLS), not by hiding buttons.
- Verified on Production with two real sponsor accounts: Sponsor A saw none of Sponsor B's property (`docs/security-verification-checklist.md`, XS1).

This builds on Topic 1 (Supabase Auth, the session-gated dashboard, and RLS-protected `property_listings`), which keeps working: the listings pages are unchanged, and old `/auth/login` links redirect to `/login`.

## How secrets are handled

- **The service-role / secret key stays server-side and never ships in the client bundle.** In fact the app does not use it at all: every query runs with the public anon/publishable key plus the sponsor's own session, so RLS always applies.
- The browser only receives two values Supabase designed to be public: the project URL and the anon/publishable key (`VITE_` names). Every variable and its rule is listed in `docs/env-var-checklist.md`.
- Browser and server code are separated: `src/lib/supabase.client.ts` (sign-in/sign-up forms only) and `src/lib/supabase.server.ts` (all sponsor data, inside server functions). TanStack Start's import protection fails the build if those files end up on the wrong side.
- Verified: no secret in the Production JavaScript or in Git; `.env.example` has placeholders only; real values live in an untracked local file and in Vercel (Production + Preview).

## What was built (by artifact)

| Area | Where |
| --- | --- |
| Requirements and threat list | `docs/sponsor-auth-requirements.md` |
| Env rules | `.env.example`, `docs/env-var-checklist.md` |
| Data model + RLS matrix | `docs/data-model-and-rls-matrix.md` |
| Migration (applied to Supabase) | `supabase/migrations/20250321000000_sponsors_properties_rls.sql` — `sponsors` (one per auth user, made by a sign-up trigger), `properties` (owner `sponsor_id = auth.uid()`), RLS on both |
| Supabase clients | `src/lib/supabase.client.ts`, `src/lib/supabase.server.ts`, `src/lib/supabase.types.ts` |
| Login and session guard | `src/routes/login.tsx`, `src/routes/dashboard.tsx` (uses `src/lib/auth/session.ts`) |
| Properties list and create | `src/routes/dashboard/properties.tsx`, `src/routes/dashboard/properties.new.tsx` |
| Verification | `docs/security-verification-checklist.md` |

## Known limitations

From `docs/security-verification-checklist.md`; nothing below is claimed as done.

- **Production re-check pending for the new sign-in message** (F1). It shows "Incorrect email or password." locally; Ryan should try one wrong password on Production to confirm.
- **Cross-sponsor writes** (creating for, editing, or deleting another sponsor's property) were blocked in a local database test with two users, not attempted through the Production UI.
- **Sign-up can reveal that an email is already registered** while "Confirm email" is off in Supabase.
- **No edit or delete screens** for properties yet (the database policies already allow owners to).
- **Properties and listings are not linked yet.** The mock Home, Portfolio, Deals, and Profile pages still show sample data.
- **Migration version clash:** this migration and Topic 1's share the version prefix `20250321000000` (both names were fixed by the tutorials). Fine for the SQL Editor; rename one before using `supabase db push`.
- **Housekeeping:** reset the Supabase database password (it was shared in an AI chat during setup), and remove the two QA accounts and their "QA Test" rows before real sponsors use the site.

## Recommended next work

1. **Richer property fields + edit/delete** — purchase price, year built, and an edit page and delete action on top of the existing UPDATE/DELETE policies.
2. **Link listings to properties** — add `property_listings.property_id` (owned by the same sponsor, enforced in RLS) so a sponsor lists one of their properties for investors.
3. **Sponsor invites and profile page** — let sponsors set `display_name` / `company_name`, invite teammates, and turn "Confirm email" on.
4. **CI with secret injection** — a GitHub Actions workflow that runs `npm run typecheck` and `npm run build` on every pull request, with the two public Supabase values injected from repository secrets (never the service-role key).

## Source documents

- `docs/sponsor-auth-requirements.md`
- `docs/data-model-and-rls-matrix.md`
- `docs/env-var-checklist.md`
- `docs/security-verification-checklist.md`
