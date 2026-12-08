# Property Listings — Data Model & Auth Boundaries (Sprint 4)

The design contract for the `property_listings` table, its ownership rule, row-level security, and which operations run on the server vs in the browser. The next step turns this into a migration; this document has no SQL.

Inputs: `docs/requirements/sponsor-auth-and-listings-brief.md` (sponsors create and view their own listings; secrets stay server-only) and `docs/setup/supabase-env-checklist.md` (env names and the public vs server-only split). Field names and allowed values reuse the Sprint 2 listing domain (`src/types/property-type.ts`, `src/types/listing-status.ts`) so the two do not drift apart.

## Table: `public.property_listings`

One row per property a sponsor lists.

| Column | Type | Nullable | Default | Rules / notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key. Never set by the client. |
| `owner_id` | `uuid` | No | `auth.uid()` | **Foreign key → `auth.users(id)`**, `on delete cascade`. The sponsor who owns the row. Always taken from the session, never from a form. |
| `title` | `text` | No | — | 3–120 characters after trimming. Example: "Maple Street Duplex". |
| `address_line1` | `text` | No | — | Street address, 1–200 characters. |
| `city` | `text` | No | — | 1–100 characters. |
| `state` | `text` | No | — | Two-letter US state code, uppercase (`UT`, `ID`). |
| `postal_code` | `text` | Yes | `null` | 5-digit ZIP or ZIP+4 (`84601`, `84601-1234`). |
| `property_type` | `text` | No | — | One of: `single_family`, `multi_family`, `condo`, `townhouse`, `commercial`, `mixed_use`, `land` (same spellings as Sprint 2 `PropertyType`). |
| `asking_price` | `bigint` | No | — | Whole US dollars, greater than 0. |
| `status` | `text` | No | `'draft'` | One of: `draft`, `in_review`, `active`, `under_contract`, `closed`, `withdrawn` (Sprint 2 `ListingStatus`). |
| `description` | `text` | Yes | `null` | Up to 2,000 characters. |
| `created_at` | `timestamptz` | No | `now()` | Set once by the database. |
| `updated_at` | `timestamptz` | No | `now()` | Refreshed by a trigger on every update. |

Allowed values are enforced with `CHECK` constraints in the database **and** by the server-side validation schema, so a bad value fails in both places.

**Indexes:** `owner_id` (every query filters by owner), and `(owner_id, created_at desc)` for the newest-first list.

## Ownership

- Every listing belongs to exactly one sponsor: `owner_id` references `auth.users(id)`.
- `owner_id` is required and defaults to `auth.uid()` (the signed-in user). The server sets it from the session; the request body can never choose or change it.
- Deleting a sponsor's auth account deletes their listings (`on delete cascade`).

## Row-level security (plain language)

RLS is **enabled** on `property_listings`. With RLS on and no matching policy, nobody can read or write a row. Four policies, all for the `authenticated` role only, all keyed on the current user's id `auth.uid()`:

| Operation | Who | Rule |
| --- | --- | --- |
| SELECT | Signed-in sponsor | Can read a row only if `owner_id = auth.uid()` |
| INSERT | Signed-in sponsor | Can insert only rows where `owner_id = auth.uid()` (WITH CHECK), so nobody can create a listing for someone else |
| UPDATE | Signed-in sponsor | Can update only their own rows (USING), and the row must still be theirs afterward (WITH CHECK), so ownership cannot be handed to another user |
| DELETE | Signed-in sponsor | Can delete only their own rows |

- **No public / world-read policy.** The brief does not ask for listings to be visible to visitors or other sponsors, so there is none. The `anon` role gets no policy.
- No policy uses `USING (true)`.

## Server vs browser operation map

| Operation | Runs where | Supabase client & key | Notes |
| --- | --- | --- | --- |
| Sign up / sign in | Browser | Browser client (`VITE_` URL + anon key) | Supabase Auth sets session cookies the server can read |
| Read the current session / gate `/dashboard` | Server (`beforeLoad` → server function) | Server client (anon key + the sponsor's session cookies) | The browser cannot fake the result |
| Sign out | Server function | Server client | Clears the session cookies |
| List my listings | Server function (route loader) | Server client with the sponsor's session | RLS returns only their rows; also filtered by `owner_id` |
| Create a listing | Server function (form action) | Server client with the sponsor's session | Input validated on the server; `owner_id` from the session |
| Update a listing | Server function | Server client with the sponsor's session | Matched by `id` **and** owner; ownership cannot change |
| Delete a listing | Not built this sprint | — | The policy exists so the database rule is complete |

- The **service-role key is server-only and is not used** for any listing operation; it would bypass RLS. It never appears in browser code or the bundle.
- Both clients use the anon key. The difference is where they run and whose session they carry, so RLS applies to every listing query.

## Out of scope

- Listing photos and documents (Supabase Storage)
- Vector / semantic search (pgvector)
- Approval workflow (who may move a listing from `in_review` to `active`)
- Investor-facing (public) listing pages and cross-sponsor visibility
- Soft delete, audit history, the Sprint 2 nested financial and ownership groups

## Open questions

- Should sponsors be able to set any status themselves, or only `draft` / `in_review` until an approvals workflow exists? This sprint allows all six; a later sprint may restrict it.
- Should the existing mock Deals page eventually read `active` listings from this table, and if so which role may see them?
- Is `asking_price` enough, or does the next sprint need the Sprint 2 financial summary (minimum investment, target raise)?
