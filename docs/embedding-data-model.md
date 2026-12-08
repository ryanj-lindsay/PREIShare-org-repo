# Property + Embedding Data Model (Sprint 5)

The contract for storing property text and its embedding. The setup plan, migration, embedding module, seed script, and search function all follow this file. Inputs: `docs/semantic-search-requirements.md`, `docs/embeddings-learner-notes.md`, `docs/vector-search-learner-notes.md`.

## Decisions at a glance

| Decision | Value |
| --- | --- |
| Table | `public.properties` (the Sprint 4 table, extended; not a new table) |
| Embedding model | Supabase built-in **gte-small** (run by a Supabase Edge Function), mean-pooled and normalized |
| Dimension | **384** — the one number used everywhere: `vector(384)` column, `vector(384)` function parameter, `EMBEDDING_DIMENSIONS = 384` in TypeScript |
| Embedded text | `title + "\n\n" + description` (title, a blank line, then description), both trimmed |
| Similarity metric | Cosine (pgvector `<=>` distance; shown to users as similarity = 1 − distance, higher is better) |
| Searchable rows | PREIshare sample catalog rows (`sponsor_id IS NULL`) with a non-null embedding |

## Table: `public.properties` (after Sprint 5)

Existing Sprint 4 columns stay, with two changes marked **changed**; new columns are marked **new**.

| Column | Logical type | Required? | Notes |
| --- | --- | --- | --- |
| `id` | uuid | Yes | Primary key. Seed rows use fixed ids so re-seeding updates instead of duplicating. |
| `sponsor_id` | uuid → `sponsors(id)` | **changed: optional** | Owner. `NULL` means a **PREIshare sample catalog row** (public, read-only). Sponsors still can only create rows owned by themselves (RLS `WITH CHECK sponsor_id = auth.uid()`). |
| `title` | text, 3–120 chars | Yes | **changed:** renamed from `name`. Shown as the result heading; part of the embedded text. |
| `description` | text, up to 2,000 chars | **new**, optional in the table | Full-sentence description. Shown as the result snippet; part of the embedded text. Required for catalog rows (the seed script refuses rows without one). |
| `address_line1`, `city`, `state`, `postal_code`, `property_type`, `unit_count`, `status` | as in Sprint 4 | as in Sprint 4 | Display fields; not embedded this sprint. |
| `embedding` | `vector(384)` | **new**, optional (nullable) | The 384 numbers gte-small produced for the embedded text. |
| `created_at`, `updated_at` | timestamptz | Yes | As before. |

## Why keep text and vector separately

- **Text columns** (`title`, `description`, address…) are what people read: the search page shows them.
- **The vector column** is what the database compares: it ranks properties by meaning but can't be shown to anyone or turned back into words.

Both are needed: the vector to *find and order* results, the text to *display* them and to *re-create* the vector if the model or the text changes.

## What text is embedded, exactly

```text
<title trimmed>

<description trimmed>
```

The same function builds this string for seeding and for any later re-embed, so a property is always embedded the same way. Search queries are embedded as the buyer typed them (trimmed). Query and property vectors both come from gte-small with 384 dimensions; a vector from any other model or size must never be stored or compared.

## Nullability and backfill

| Row kind | `embedding` | Searchable? |
| --- | --- | --- |
| PREIshare sample catalog row (`sponsor_id IS NULL`) | **Must be filled** by the seed script before demo; the script fails rather than inserting without one | Yes |
| Sponsor's own property (Sprint 4 rows and new ones) | `NULL` this sprint (embedding sponsor properties is out of scope) | No; the search function skips null embeddings |
| Any row after its `title` or `description` changes | Becomes **stale**; re-embedding on update is out of scope this sprint, so re-run the seed for catalog rows | n/a |

## Who can read what (RLS, building on Sprint 4)

- Sponsor rows: unchanged. Only the owning sponsor can read or change them.
- Catalog rows (`sponsor_id IS NULL`): **anyone (logged out or signed in) may read**, through one new SELECT policy limited to `sponsor_id IS NULL`. Nobody can insert, update, or delete them through the app; only the seed script (server-side, service-role key) writes them.

## In scope vs out of scope

In scope (matches `docs/semantic-search-requirements.md`): the three column changes above, the 384-dimension embedding, sample catalog rows with embeddings, a read-only public view of those rows, a cosine-similarity search over them.

Out of scope: new tables for search, auth or billing changes, embedding sponsors' private properties, re-embedding on update, a vector index tuned for scale, filters, hybrid keyword + vector ranking.

## Consistency rules for later steps

1. **One dimension:** 384 in the SQL column, the SQL function signature, and `EMBEDDING_DIMENSIONS`. Generated vectors are length-checked before they are stored or used.
2. **One model:** gte-small for both stored and query vectors (see `docs/embeddings-learner-notes.md`, misconceptions 1–2).
3. **One metric:** cosine `<=>`; the returned score is named `similarity` and higher means closer (see `docs/vector-search-learner-notes.md`).
4. **One embedded-text format:** title, blank line, description.
