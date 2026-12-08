# Sponsor Auth & Property Listings — Requirements Brief (Sprint 4)

Author: Ryan Lindsay
Sprint 4, Topic 1 — Supabase Auth and Postgres-backed property listings

## Client story (restated)

PREIshare sponsors need to sign in securely and manage real property listings that are saved in PostgreSQL, not mock arrays that vanish on refresh. Supabase provides the login service and the database. Secret keys and privileged database access stay on the server and never ship in the browser bundle.

## Actors

| Actor | Goal |
| --- | --- |
| Sponsor | Sign up and log in, then create and view **their own** property listings in the dashboard |
| Unauthenticated visitor | Can reach the public pages (`/`, `/about`) and the sign-in / sign-up pages only; cannot open `/dashboard` or see any listing data |
| System (server) | Reads the sponsor's session on the server, gates dashboard routes, and talks to Supabase with the correct key for each job |

## Goals for this sprint

1. Sponsors can register and log in with email and password (Supabase Auth).
2. Every page under `/dashboard` requires a valid session; logged-out visitors are sent to the login page.
3. Property listings are stored in a Postgres table in Supabase, not in client-side mock data.
4. A sponsor can create a listing and see the listings they own, and only those (row-level security).
5. Environment values are split: the Supabase URL and anon/publishable key may reach the browser; the service-role key and other secrets stay server-only.

## Out of scope (defer)

- Payments, investing flows, document uploads, and listing photos
- Admin roles, listing approvals, and reviewer workflows
- Social / OAuth sign-in providers (email + password only)
- pgvector property search (later sprint)
- Moving the existing mock Home / Portfolio / Deals / Profile widgets to live data
- Custom domains, multi-tenant organizations, password-reset email design

## Current dashboard observations

Taken from the repo on `main` at the start of Sprint 4:

- Framework: TanStack Start (React 19) with file-based routes in `src/routes/`, Vite 8, Tailwind CSS v4, strict TypeScript, npm.
- Routes found: `/` (`src/routes/index.tsx`), `/about`, and the dashboard layout `src/routes/dashboard/route.tsx` (wraps every page in `AppShell`) with `/dashboard`, `/dashboard/portfolio`, `/dashboard/deals`, `/dashboard/profile`.
- Listings today: none persisted. All dashboard figures come from `MOCK_*` constants in `src/data/mock-dashboard.ts` (holdings, deals, activity, profile). Typed listing models from Sprint 2 live in `src/types/` but nothing stores them.
- Auth today: none. `src/lib/user.ts` has a stub `getUser()` that always returns `null`, and the header shows a "Demo investor" placeholder.
- Backend / env today: no Supabase package, no `.env.example`, no server functions. `.gitignore` already ignores `.env` and `*.local`.
- Deployed on Vercel (Hobby) from `main`; any new env values must also be added in Vercel's project settings.
- Gaps this sprint must close: sign-up / log-in pages, a session-gated dashboard layout, a `property_listings` table with RLS, server functions for list and create, listings pages in the dashboard, and env separation.

## Success criteria (how we know it worked)

- [ ] A sponsor can sign up at `/auth/signup`, log in at `/auth/login`, and lands on the protected dashboard.
- [ ] Opening any `/dashboard` URL while logged out redirects to `/auth/login`.
- [ ] A sponsor can sign out and is then blocked from the dashboard again.
- [ ] Creating a listing at `/dashboard/listings/new` saves a row in Postgres, and it is still on `/dashboard/listings` after a page refresh.
- [ ] A second sponsor account cannot see the first sponsor's listings (row-level security).
- [ ] No service-role key or other secret appears in client code, the built browser bundle, or any committed file.
- [ ] `.env.example` lists every required variable with placeholder values only; real values live in an untracked local env file and in Vercel settings.

## Server-only boundary (must not ship to the browser)

- The Supabase **service-role** key, under any name, and anything that bypasses row-level security
- Direct Postgres connection strings and the database password
- Any future admin or bypass credentials

Client-safe (exposed on purpose by Supabase's design):

- The Supabase project URL
- The anon / publishable key. It only grants what row-level security allows, so it is never treated as a way around those rules.

## Implementation notes for later prompts

- Read the session on the server (route `beforeLoad` / server functions) so the browser cannot fake being logged in.
- Listing reads and writes go through TanStack Start server functions that use the signed-in sponsor's session, so RLS applies; the owner id always comes from the session, never from the form.
- The table, columns, and RLS policies are designed in `docs/data-model/` before any SQL is written.
- The sprint handoff maps what shipped back to the goals and success criteria above.
