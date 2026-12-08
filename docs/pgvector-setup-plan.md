# pgvector Setup Plan and Migration Order (Sprint 5)

How the database is prepared for embeddings, in what order, and how to check it worked. **Source of truth for names and sizes: `docs/embedding-data-model.md`.** This plan does not change them.

## What gets set up

| Item | Value (from the data model) |
| --- | --- |
| Extension | `vector` (pgvector), installed in Supabase's `extensions` schema |
| Table | `public.properties` (existing Sprint 4 table, altered) |
| Text columns | `name` renamed to `title`; new `description text` (≤ 2,000 chars) |
| Embedding column | `embedding extensions.vector(384)`, nullable |
| Owner change | `sponsor_id` becomes nullable; `NULL` = public sample catalog row |
| New read rule | One SELECT policy for `anon` and `authenticated` on catalog rows only (`sponsor_id IS NULL`) |

## Migration order

1. **Enable pgvector first:** `create extension if not exists vector with schema extensions;`. The `vector` type doesn't exist until this runs, so no vector column can come before it.
2. **Alter the table:** rename `name` → `title`, add `description`, add `embedding vector(384)`, make `sponsor_id` nullable.
3. **Policies and grants:** add the catalog-only SELECT policy and grant `SELECT` on `properties` to `anon` (row-level security still limits `anon` to catalog rows).
4. **Search function (separate, later migration):** `match_properties(query_embedding vector(384), match_count int)`, defined in `supabase/migrations/20250315000001_match_properties_function.sql` after the column exists.

File: `supabase/migrations/20250315000000_enable_pgvector_properties.sql` (name fixed by the tutorial).

**Ordering caveat:** that filename sorts *before* the Sprint 4 migrations (`20250321000000_…`), but it alters the `properties` table those create. It is applied by hand in the Supabase SQL Editor *after* them, which works. The migration checks that `public.properties` exists and stops with a clear message otherwise. If the team adopts `supabase db push`, rename the files so the order on disk matches the order they were applied.

## Similarity approach

- **Metric:** cosine distance with pgvector's `<=>` operator. gte-small vectors are normalized, so cosine is the natural fit, and it matches `docs/vector-search-learner-notes.md`.
- **Ranking:** order by `embedding <=> query_embedding` ascending (closest first), return `1 - distance` as `similarity` (higher is better), limited to `match_count`.
- **Tradeoff:** without an index, Postgres compares the query with every row (an exact scan). That is perfectly accurate and fast for a few dozen rows, but slows down as the table grows to many thousands. An approximate index (HNSW with `vector_cosine_ops`) makes large searches fast at the cost of slight inaccuracy, build time, and memory.

## Index guidance

**Deferred.** The demo has about 8–12 catalog rows; an exact scan takes well under a millisecond and returns the true best matches. Adding an HNSW index now would add complexity without a measurable benefit. Revisit once catalog rows reach roughly 10,000, using `create index … using hnsw (embedding vector_cosine_ops)`, the same metric as the search.

## Where embeddings are generated

- A Supabase **Edge Function named `embed`** runs Supabase's built-in gte-small model (`Supabase.ai.Session('gte-small')`, `mean_pool: true`, `normalize: true`) and returns `{ embedding: number[] }` (384 numbers). No third-party API key is involved.
- The app calls it only from server code (`src/lib/embeddings/generate.ts`). The seed script calls it from a GitHub Actions job.
- The function accepts only POST requests with non-empty text up to 2,000 characters, to limit abuse of a publicly reachable endpoint.

## Environment variables (names only — never values)

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local`, Vercel, GitHub Actions | Project URL; also the base URL of the `embed` function |
| `VITE_SUPABASE_ANON_KEY` | `.env.local`, Vercel, GitHub Actions | Public key sent when calling the `embed` function and the database |
| `SUPABASE_SERVICE_ROLE_KEY` | **GitHub Actions secret only** | Used only by the seed script to write catalog rows (no RLS policy lets the app write them). Never in Vercel, `VITE_` names, app code, or chat. |

See `docs/env-var-checklist.md` for the client-safe vs server-only rules.

## Verification after applying the migration

Run in the Supabase SQL Editor:

| Check | Query intent | Expected |
| --- | --- | --- |
| Extension installed | `select extname, extversion from pg_extension where extname = 'vector'` | One row |
| Column type and dimension | `select format_type(atttypid, atttypmod) from pg_attribute where attrelid = 'public.properties'::regclass and attname = 'embedding'` | `vector(384)` |
| Embedding nullable | `attnotnull` for `embedding` | `false` (rows can exist before seeding) |
| Title and description present | columns `title`, `description` exist; `name` no longer exists | As stated |
| `sponsor_id` nullable | `attnotnull` for `sponsor_id` | `false` |
| Catalog policy | `pg_policies` for `properties` | 5 policies, including the catalog SELECT for `anon, authenticated` |
| Sponsor isolation unchanged | Sponsor A still sees none of Sponsor B's properties | Same as Sprint 4 |

## Out of scope for this step

The `embed` Edge Function code, the TypeScript embedding module, seeding sample properties and generating their embeddings, the `match_properties` function, the search API route, and the search page. Each has its own later step.
