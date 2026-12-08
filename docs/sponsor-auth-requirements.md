# PREIshare Sponsor Auth & Property Listings — Security Requirements

Author: Ryan Lindsay
Sprint 4, Topic 2 — Sponsor authentication, row-level security, and protected properties

## 1. Context

PREIshare sponsors need a dashboard where they can sign in, see the properties they manage, and add new ones. Data lives in Postgres via Supabase. Secret keys must never ship to the browser.

Topic 1 already added email/password sign-in, a session-gated `/dashboard`, and sponsor-owned **listings** (`property_listings`, offerings shown to investors). This topic adds a **sponsor profile** and the sponsor's **properties**: the buildings or assets a sponsor owns or manages, which listings can later be created from. The same security rules apply to both.

## 2. Actors

| Actor | Description | Signed in? |
| --- | --- | --- |
| Anonymous visitor | Anyone not logged in | No |
| Sponsor | Partner who manages their own properties and listings | Yes (sponsor account, email + password) |
| Admin | Internal operator who could moderate all sponsors | Out of scope this topic |

## 3. User stories (in scope)

1. As a **sponsor**, I can sign in with my email and password at `/login` so the app knows who I am.
2. As a **sponsor**, after signing in I can open `/dashboard/properties` and see a list of **only my** properties.
3. As a **sponsor**, I can create a new property at `/dashboard/properties/new`, and it is owned by my account automatically.
4. As a **sponsor**, I can sign out, after which the dashboard is closed to me until I sign in again.
5. As an **anonymous visitor**, I can reach `/login` but I cannot open any `/dashboard` page or read or change any property.

## 4. Non-goals (out of scope this topic)

- Anonymous (public) create, update, or delete of properties, or any public read of sponsor properties
- An admin console or cross-sponsor moderation
- Putting the Supabase **service-role** (secret) key in any client/browser code, `VITE_` variable, or bundle
- Password-reset email polish, OAuth/social login, magic links, multi-factor auth
- Editing or deleting properties in the UI (the database rules allow owners to; no screens yet)
- Linking properties to listings, photos, documents, or search

## 5. Success criteria

- [ ] A sponsor can sign in at `/login` and lands on `/dashboard`.
- [ ] A wrong password shows a readable error and stays on `/login`.
- [ ] Logged out, every `/dashboard` URL (including `/dashboard/properties` and `/dashboard/properties/new`) redirects to `/login`.
- [ ] Sign out clears the session and returns to `/login`.
- [ ] `/dashboard/properties` shows only properties whose owner is the signed-in sponsor; a second sponsor sees none of the first sponsor's properties.
- [ ] Creating a property stores a row whose owner is the signed-in sponsor, and it appears in the list after a reload.
- [ ] The browser only ever receives the public Supabase URL and anon/publishable key; the service-role key is never in client code, the bundle, Git, or this repo's docs.
- [ ] Ownership is enforced by Postgres Row-Level Security, not only by what the UI shows.

## 6. Simple threat list

| Threat | What goes wrong | Requirement to mitigate |
| --- | --- | --- |
| Stolen or reused session | Attacker acts as the sponsor | Protected routes check the session on the server with Supabase (`auth.getUser()`); sign out clears the session cookies; cookies are not readable by other sites |
| Guessing another sponsor's property id | Attacker reads or edits someone else's property by id | RLS denies any row whose owner is not `auth.uid()`, even when the id is known; queries never accept an owner id from the client |
| Leaked service-role key | Attacker bypasses RLS with full database access | The app does not use the service-role key at all; never in client code, Git, screenshots, chats, or Vercel unless a server-only task needs it |
| Security by hiding buttons | UI hides controls but the API still allows writes | Rules live in Postgres RLS and server functions; the browser has no privileged path |
| Forged owner on create | Form or request sets someone else as owner | The server sets the owner from the session; the INSERT policy's `WITH CHECK` rejects any other owner |

## 7. Environment & secret hygiene notes (requirements only)

- **Public (browser-safe):** Supabase project URL and anon/publishable key, using the `VITE_` prefix so Vite includes them in the client bundle on purpose.
- **Secret (server-only):** the Supabase service-role key, with no `VITE_` prefix, read only in server-only code (and not used by this app today).
- No real values in any committed file, including this one: names and purposes only. Real values live in a git-ignored local env file and in Vercel's environment settings.
- The env template and checklist (`.env.example`, `docs/env-var-checklist.md`) and the browser/server Supabase clients must follow these rules.

## 8. Open questions for the team

- **Login method:** email + password for this sprint (already working from Topic 1). Magic links can come later.
- **Sponsor profile table:** assumed separate from `auth.users`: a `sponsors` row per auth user holding display name and company, so properties can reference a sponsor. Confirmed in the data-model step.
- Should "Confirm email" be required before a sponsor's first sign-in in production?
- When a property is listed for investors, should the listing reference the property row?

## 9. How later steps use this brief

This file is the contract for env separation, the sponsors/properties data model and RLS matrix, the migration, the Supabase clients, the login and dashboard routes, the properties list and create flows, and the end-to-end security verification checklist.
