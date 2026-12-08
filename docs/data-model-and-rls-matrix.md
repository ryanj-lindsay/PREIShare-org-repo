# Sponsors & Properties — Data Model and RLS Policy Matrix (Sprint 4, Topic 2)

The design contract for the `sponsors` and `properties` tables and the row-level security rules that protect them. The migration step implements exactly this; no SQL here.

Inputs: `docs/sponsor-auth-requirements.md` (actors, stories, threats) and `docs/env-var-checklist.md` (public vs server-only keys).

## Entities

```text
auth.users (managed by Supabase Auth)
   │ 1 ─── 1
   ▼
public.sponsors        one profile per signed-in sponsor
   │ 1 ─── many
   ▼
public.properties      buildings/assets a sponsor owns or manages
```

`properties` are separate from Topic 1's `property_listings`: a property is something a sponsor manages; a listing is an offering shown to investors. Linking a listing to a property is future work.

### `public.sponsors`

| Column | Type | Nullable | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | — | Primary key **and** foreign key → `auth.users(id)` `on delete cascade`. One sponsor row per auth user. |
| `display_name` | `text` | Yes | `null` | Up to 80 characters. |
| `company_name` | `text` | Yes | `null` | Up to 120 characters. |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | Refreshed by trigger on update. |

**How rows are created:** a trigger on `auth.users` inserts the matching `sponsors` row whenever someone signs up, so every signed-in user has a sponsor row before they create a property. The migration also backfills rows for accounts that already exist.

### `public.properties`

| Column | Type | Nullable | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key. |
| `sponsor_id` | `uuid` | No | `auth.uid()` | **Owner.** Foreign key → `sponsors(id)` `on delete cascade`; equal to the owner's `auth.users.id`, so policies compare it directly with `auth.uid()`. Set from the session, never from a form. |
| `name` | `text` | No | — | The property's title on its dashboard card, 3–120 characters ("Maple Street Duplex"). |
| `address_line1` | `text` | No | — | 1–200 characters. |
| `city` | `text` | No | — | 1–100 characters. |
| `state` | `text` | No | — | Two-letter uppercase code (`UT`). |
| `postal_code` | `text` | Yes | `null` | ZIP or ZIP+4. |
| `property_type` | `text` | No | — | Same seven values as Sprint 2 / Topic 1: `single_family`, `multi_family`, `condo`, `townhouse`, `commercial`, `mixed_use`, `land`. |
| `unit_count` | `integer` | Yes | `null` | Number of units, 1–10,000 when given. |
| `status` | `text` | No | `'owned'` | One of `acquiring`, `owned`, `renovating`, `stabilized`, `sold`. |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | Refreshed by trigger on update. |

Indexes: `properties (sponsor_id)` and `properties (sponsor_id, created_at desc)` for the newest-first list.

## RLS policy matrix

RLS is **enabled on both tables**. With RLS on, any operation without a matching policy is denied. "Own" means the row's owner column equals `auth.uid()`.

| Table | Operation | `anon` (logged out) | `authenticated` sponsor | Policy rule |
| --- | --- | --- | --- | --- |
| `sponsors` | SELECT | Denied | Own row only | `USING (id = auth.uid())` |
| `sponsors` | INSERT | Denied | Own row only (normally done by the signup trigger) | `WITH CHECK (id = auth.uid())` |
| `sponsors` | UPDATE | Denied | Own row only; cannot change `id` to someone else | `USING (id = auth.uid()) WITH CHECK (id = auth.uid())` |
| `sponsors` | DELETE | Denied | Denied (no policy; rows go away with the auth user) | — |
| `properties` | SELECT | Denied | Own rows only | `USING (sponsor_id = auth.uid())` |
| `properties` | INSERT | Denied | Only rows owned by themselves | `WITH CHECK (sponsor_id = auth.uid())` |
| `properties` | UPDATE | Denied | Own rows only; cannot hand a row to another sponsor | `USING (sponsor_id = auth.uid()) WITH CHECK (sponsor_id = auth.uid())` |
| `properties` | DELETE | Denied | Own rows only | `USING (sponsor_id = auth.uid())` |

- **No anonymous access at all:** the `anon` role gets no table privileges and no policies on either table. There is no public read of sponsor properties.
- No policy uses `USING (true)`; every authenticated rule is ownership-scoped, never "any signed-in user".
- The service-role key would bypass all of this; the app does not use it (`docs/env-var-checklist.md`).

## Where each operation runs

| Operation | Runs | Client |
| --- | --- | --- |
| Sign in / sign out | Browser form → Supabase Auth; sign-out through a server function | `src/lib/supabase.client.ts` (sign-in), `src/lib/supabase.server.ts` (sign-out) |
| Session check for `/dashboard` | Server (route `beforeLoad` → server function) | `src/lib/supabase.server.ts` |
| List my properties | Server function in the `/dashboard/properties` route | `src/lib/supabase.server.ts` with the sponsor's session (RLS applies) |
| Create a property | Server function in the `/dashboard/properties/new` route | `src/lib/supabase.server.ts`; `sponsor_id` from the session |

## Requirement → design mapping

| Requirement (`docs/sponsor-auth-requirements.md`) | Design element |
| --- | --- |
| Story 1 — sponsor signs in | Supabase Auth (email + password); `sponsors` row created by trigger on sign-up |
| Story 2 — see only my properties | `properties` SELECT policy `sponsor_id = auth.uid()`; list query runs server-side with the sponsor's session |
| Story 3 — create a property owned by me | `sponsor_id` default `auth.uid()`, set from the session; INSERT `WITH CHECK (sponsor_id = auth.uid())` |
| Story 5 — anonymous visitor cannot read or change properties | No `anon` privileges or policies; dashboard routes redirect to `/login` |
| Threat: guessing another sponsor's property id | SELECT/UPDATE/DELETE all filtered by `sponsor_id = auth.uid()` regardless of id |
| Threat: forged owner on create | INSERT/UPDATE `WITH CHECK` rejects any `sponsor_id` other than the caller |
| Threat: leaked service-role key | Not used by the app; server-only if ever added |
| Threat: security by hiding buttons | All rules live in RLS, not in React |

## Out of scope / open questions

Out of scope: admin or cross-sponsor policies, public marketplace reads, property photos/documents, linking properties to listings, edit/delete screens.

Open questions:
- Should a property's `status` changes be audited (who changed what and when)?
- Should `sponsors.display_name` be required at sign-up, or editable later on a profile page?
- When properties are linked to listings, should deleting a property be blocked while it has active listings?
- Migration naming: the tutorial requires `20250321000000_sponsors_properties_rls.sql`, which shares its version prefix with Topic 1's `20250321000000_property_listings.sql`. That is fine for the SQL Editor, but the Supabase CLI would reject duplicate versions; rename one before adopting `supabase db push`.
