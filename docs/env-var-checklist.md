# Environment Variable Checklist (Sprint 4, Topic 2)

Every variable in `.env.example`, whether it may reach the browser, and why. Rules come from `docs/sponsor-auth-requirements.md` §7. Setup walkthrough for the Supabase dashboard: `docs/setup/supabase-env-checklist.md`.

## How the split works

- **Client-safe** variables start with `VITE_`. Vite copies them into the browser bundle on purpose, so anyone can see them in DevTools. Only values Supabase designed to be public go here.
- **Server-only** variables have **no** `VITE_` prefix. Vite never puts them in the bundle; they may be read only by server code (server functions, `src/lib/supabase.server.ts`).
- Real values go in a git-ignored local file (`.env.local`) and in Vercel → Settings → Environment Variables (Production + Preview). Never in Git, docs, screenshots, or chats.

## Variables

| Variable | Client-safe or server-only | Used by | Why |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | **Client-safe** | `src/lib/supabase.client.ts`, `src/lib/supabase.server.ts` | The project's public API address; it identifies the project but grants nothing by itself |
| `VITE_SUPABASE_ANON_KEY` | **Client-safe** | `src/lib/supabase.client.ts`, `src/lib/supabase.server.ts` | The anon / publishable key is meant for browsers. It acts as the `anon` role, or as the signed-in sponsor once a session is attached, so Row-Level Security decides every row it can touch |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Nothing today | **It bypasses Row-Level Security**: any request with it can read and change every sponsor's data. It must only ever be read in server-only code, never get a `VITE_` prefix, and never be imported by browser code. The app does not need it, so leave it unset locally and do not add it to Vercel |

## Checks before every commit

- [ ] `git status` does not list `.env`, `.env.local`, or any `.env.*` file except `.env.example`.
- [ ] `git check-ignore -v .env .env.local` prints a `.gitignore` rule for each.
- [ ] `.env.example` contains placeholders only (`your-project-ref`, `your-anon-or-publishable-key`, `your-service-role-key`).
- [ ] `git grep SERVICE_ROLE -- src` finds nothing (the key is never read by app code).
- [ ] No Supabase URL or key is hard-coded as a string in any `.ts` / `.tsx` file; code reads them from env.

## If a secret leaks

If the service-role key (or the database password) ever lands in Git, a chat, or a screenshot: rotate it in Supabase immediately (Project Settings → API Keys / Database), update the local and Vercel values, then remove it from history. Deleting the file alone does not undo the leak.
