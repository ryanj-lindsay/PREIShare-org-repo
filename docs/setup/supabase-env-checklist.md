# Supabase & Environment Setup Checklist (Sprint 4)

A beginner checklist for connecting PREIshare to Supabase without leaking secrets. Goals and the server-only boundary come from `docs/requirements/sponsor-auth-and-listings-brief.md`.

## 1. Create or open the Supabase project

- [ ] Sign in at https://supabase.com/dashboard (GitHub sign-in works).
- [ ] **New project** → name it `preishare`, pick the region closest to Utah (for example West US), and set a strong **database password**. Save that password in a password manager; it is not an API key and the app does not use it.
- [ ] Wait until the project shows as ready (Postgres takes a minute or two to provision).

## 2. Find the three values

In the project: **Project Settings → API** (newer dashboards: **Project Settings → API Keys** and **Data API**).

| Value in the dashboard | Variable name | Who may see it |
| --- | --- | --- |
| Project URL | `VITE_SUPABASE_URL` | **Public** — browser and server |
| `anon` / publishable key | `VITE_SUPABASE_ANON_KEY` | **Public** — browser and server; RLS limits what it can do |
| `service_role` (secret) key | `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** — never in the browser, chat, screenshots, or Git |

If the labels differ, match by purpose: the publishable/anon key is the one meant for browsers; the service-role/secret key bypasses row-level security.

## 3. Public vs server-only rules

- Vite ships only variables whose names start with `VITE_` to the browser. That prefix is how this project marks a value as public.
- **The service-role key must never ship in the client bundle.** Never give it a `VITE_` prefix, never read it in `src/lib/supabase/client.ts` or any component, and never commit it.
- The Sprint 4 app signs sponsors in and reads/writes listings with the anon key plus the sponsor's own session, so row-level security always applies. It does not need the service-role key.
- Real values are never pasted into issues, pull requests, docs, or AI chats that get saved.

## 4. Which files are committed

| File | Committed? | Contains |
| --- | --- | --- |
| `.env.example` | **Yes** | Variable names and placeholders only |
| `.env.local` (or `.env`) | **No** — git-ignored | Your real values, on your computer only |
| Vercel → Project Settings → Environment Variables | Not in Git | Real values for the deployed site |

`.gitignore` ignores `.env`, `.env.*` (except `.env.example`), and `*.local`.

## 5. Set up your local env file

- [ ] Copy the template: `cp .env.example .env.local`
- [ ] Paste the real Project URL and anon key into `.env.local`. Leave `SUPABASE_SERVICE_ROLE_KEY` empty unless a server-only task needs it.
- [ ] Confirm Git ignores it: `git check-ignore -v .env.local` prints a `.gitignore` rule, and `git status` does not list `.env.local`.

## 6. Set up Vercel (deployed site)

- [ ] Vercel → the PREIshare project → **Settings → Environment Variables**.
- [ ] Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for **Production** and **Preview**.
- [ ] Do **not** add the service-role key unless a future server-only feature needs it, and then never with a `VITE_` prefix.
- [ ] Redeploy so the new values are built in (Vite reads `VITE_` values at build time).

## 7. Smoke checks before feature work

- [ ] `npm run dev` still starts and `/dashboard` still loads.
- [ ] Search tracked files for your real keys (`git grep` with the first few characters of each key): **zero matches**.
- [ ] Search the code for `SUPABASE_SERVICE_ROLE_KEY`: it appears only in `.env.example` and docs, never in `src/`.
- [ ] After a production build (`npm run build`), the service-role key does not appear anywhere in `.output/public/` (the browser files).
