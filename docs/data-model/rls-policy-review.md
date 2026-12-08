# Row-Level Security Review — `property_listings` (Sprint 4)

Reviews `supabase/migrations/20250321000000_property_listings.sql` against the design in `docs/data-model/property-listings-schema.md`: what each policy allows, how to apply the migration, how it was tested, and the remaining risks.

## What the migration creates

- Table `public.property_listings` with the 13 columns from the design (types, nullability, defaults, and `CHECK` constraints for title/address lengths, two-letter state, ZIP format, the 7 property types, positive price, the 6 statuses, and description length).
- `owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade`.
- Indexes on `owner_id` and `(owner_id, created_at desc)`.
- A trigger that sets `updated_at = now()` on every update.
- RLS **enabled**, four policies (below), and table privileges for the `authenticated` role only (`anon` has none).

## Policies in plain language

All four apply only to the `authenticated` role (a signed-in sponsor) and compare the row's `owner_id` with `auth.uid()`, the id of the user making the request. `auth.uid()` is wrapped in `(select …)` so Postgres evaluates it once per query instead of once per row.

| Policy | Operation | Rule | What it prevents |
| --- | --- | --- | --- |
| Sponsors can view their own listings | SELECT | `USING (owner_id = auth.uid())` | Reading any other sponsor's listings |
| Sponsors can create listings they own | INSERT | `WITH CHECK (owner_id = auth.uid())` | Creating a listing in someone else's name |
| Sponsors can update their own listings | UPDATE | `USING` and `WITH CHECK (owner_id = auth.uid())` | Editing others' rows, and handing your own row to another user |
| Sponsors can delete their own listings | DELETE | `USING (owner_id = auth.uid())` | Deleting others' rows |

Not present, on purpose: any policy for `anon`, any `USING (true)`, any public read, and any use of the service-role key. Logged-out visitors are refused at the privilege level (`permission denied`) before RLS is even consulted.

## Alignment with the design doc

| Design decision | In the migration |
| --- | --- |
| `owner_id` required, FK to `auth.users` | Yes, `not null`, `references auth.users (id) on delete cascade` |
| Owner set from the session | Default `auth.uid()`; INSERT policy rejects any other value |
| Own-row SELECT / INSERT / UPDATE / DELETE | One policy each, `authenticated` only |
| No public read | No `anon` grant or policy |
| `created_at` / `updated_at` with defaults, `updated_at` refreshed | Defaults `now()`; trigger on update |
| Allowed values match Sprint 2 types | `CHECK` lists match `PropertyType` and `ListingStatus` |
| Index for owner lookups | Two owner-based indexes |

## How to apply

**Option A — Supabase SQL Editor (no CLI needed)**

1. Supabase dashboard → your project → **SQL Editor** → **New query**.
2. Paste the full contents of `supabase/migrations/20250321000000_property_listings.sql`.
3. Click **Run**. Expect "Success. No rows returned."
4. **Table Editor** → `property_listings`: the table exists and the RLS badge shows it is enabled. **Authentication → Policies** lists the four policies above.

**Option B — Supabase CLI** (if the project is linked): `supabase db push`.

Run it once. If it fails partway, read the error, fix the SQL, and re-run in a fresh query; never leave the table without RLS enabled.

## Local test before applying

The migration was run against a local PostgreSQL 16 database with a small stand-in for Supabase's `auth` schema (`auth.users`, `auth.uid()` read from the request's user id, and the `anon` / `authenticated` roles), then exercised as two different users:

| Check | Result |
| --- | --- |
| User A inserts a listing without `owner_id`; it defaults to A | Pass |
| User A lists listings: sees only A's row, not B's | Pass |
| User A inserts a listing with `owner_id` = B | Rejected: "new row violates row-level security policy" |
| User A updates B's row | `UPDATE 0` (row invisible) |
| User A changes own row's `owner_id` to B | Rejected by the UPDATE `WITH CHECK` |
| User A updates own row; `updated_at` moves forward | Pass |
| User A deletes B's row | `DELETE 0` |
| Logged-out (`anon`) reads the table | "permission denied" |
| Invalid values (lowercase state, unknown type, negative price) | Rejected by `CHECK` constraints |

The stand-in is not Supabase itself, so the same checks must be repeated against the real project with two real sponsor accounts (Sprint 4 verification checklist).

## Risks and open questions

- **Applied to Supabase: pending.** The PREIshare Supabase project still has to be created; the migration has only been tested locally. Apply it before wiring the app.
- **Status is not restricted.** A sponsor can set any of the six statuses, including `active`, because there is no approvals workflow yet. A later sprint may limit sponsors to `draft` / `in_review`.
- **Service-role key bypasses all of this.** Any future server code that uses it skips RLS entirely; keep it out of listing reads and writes.
- **No public listings.** If investors should later see `active` listings, that needs a new, deliberately narrow SELECT policy (for example `status in ('active','under_contract')`), not a change to these.
- **Cascade delete.** Deleting a sponsor's auth account deletes their listings with no history; revisit if audit history is needed.
