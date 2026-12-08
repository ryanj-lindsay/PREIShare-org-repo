# Semantic Property Search: Sprint 5 Handoff

A one-page summary for a mentor or teammate. Everything here comes from four files; each fact names where it came from:

- **[REQ]** `docs/semantic-search-requirements.md`
- **[MODEL]** `docs/embedding-data-model.md`
- **[PLAN]** `docs/pgvector-setup-plan.md`
- **[VERIFY]** `docs/semantic-search-verification.md`

Try it: **https://vercel-app-psi-rouge.vercel.app/search** (no sign-in needed).

## 1. The client story

A buyer types what they want in their own words, like *"quiet cabin near water with good rental upside."* Keyword search fails here: a good listing might say "lakefront," "dock," and "booked most summer weekends," and never use the buyer's words. **[REQ]**

So PREIshare now searches by **meaning**. Each property description becomes an *embedding*, a list of 384 numbers that captures what the text is about. The buyer's words become one too, and the properties whose numbers are closest come first. **[REQ] [MODEL]**

It works on the live site: that exact query returns the *Lakefront vacation cabin* first. The trick query *"place to escape the city and fish on weekends"* also finds the cabin first, and puts the downtown office last. **[VERIFY]**

## 2. Stakeholder goals → what was built

| Who / goal | Delivered in |
| --- | --- |
| Buyer: describe a property in plain words and see the best matches | `src/routes/search.tsx` (page at `/search`) |
| App: one safe server endpoint for searches | `src/routes/api/properties/search.ts` (`POST /api/properties/search`) |
| Builder: turn text into embeddings | `src/lib/embeddings/types.ts`, `src/lib/embeddings/generate.ts`, `supabase/functions/embed/index.ts` |
| Builder: store embeddings next to properties | `supabase/migrations/20250315000000_enable_pgvector_properties.sql` |
| Builder: rank properties by similarity in the database | `supabase/migrations/20250315000001_match_properties_function.sql`, `src/lib/property-search.ts` |
| Builder: load sample data to demo with | `data/sample-properties.json`, `scripts/seed-property-embeddings.ts`, `.github/workflows/seed-property-embeddings.yml` |
| Team: explain and prove it works | `docs/embeddings-learner-notes.md`, `docs/vector-search-learner-notes.md`, `docs/semantic-search-verification.md` |

## 3. Key decisions

| Decision | Value | Source |
| --- | --- | --- |
| Table | The existing `public.properties`, extended (not a new table) | [MODEL] |
| What is embedded | `title`, a blank line, then `description` (both trimmed) | [MODEL] |
| Model and size | Supabase's built-in **gte-small**, **384** numbers per vector, everywhere: SQL column, SQL function, `EMBEDDING_DIMENSIONS` | [MODEL] [PLAN] |
| Where embeddings are made | A Supabase Edge Function named `embed`. No outside AI service and no extra API key. The app calls it only from server code | [PLAN] |
| Distance metric | **Cosine** distance (pgvector's `<=>`), smallest first. Shown as `similarity = 1 − distance`, so **higher = more similar** | [PLAN] [VERIFY] |
| Top-K | 5 results by default (the page asks for 5); the API allows 1–20 | `match_properties`, [VERIFY] |
| Which rows are searchable | Only the public sample catalog (`sponsor_id` is empty) that has an embedding. Sponsors' own properties stay private | [MODEL] |
| Vector index | None yet: 8 rows are searched exactly in under a millisecond. Revisit around 10,000 rows (HNSW, cosine) | [PLAN] |
| Seed path | Run by hand from GitHub Actions ("Seed property embeddings"). It embeds every row first and then writes them all, updating by fixed id, so re-running never duplicates | [PLAN] [VERIFY] |
| Secrets | The service-role key lives **only** in GitHub Actions secrets. Vercel and the browser only have the public URL and public key | [PLAN] [VERIFY] |

## 4. Scope

**In scope (done):** learner notes on embeddings and similarity; the data model with an embedding column in Supabase/pgvector; 8 sample properties with stored embeddings; the database search function and TypeScript helper; the API route and search page; the verification report and this handoff. **[REQ]**

**Out of scope:** maps, photos, filters (price, beds, location), sorting, pagination; sign-in or permission changes, saved searches, alerts; hybrid keyword + vector ranking; background jobs and automatic re-embedding; embedding sponsors' properties; large-data indexes. **[REQ]**

## 5. Honest demo limitations

- **Tiny catalog.** Only 8 made-up Utah properties. Results look great partly because each listing is very different from the others. **[VERIFY]**
- **No downtown condo exists.** Requirement query 2 ("walkable downtown condo…") returns the Main Street building first, but the *ski* condo comes second because it shares the word "condo." **[VERIFY]**
- **Scores look similar.** Most fall between 0.75 and 0.93. The order is meaningful; a score is not a percentage or a confidence. **[VERIFY]**
- **Every search returns 5 results**, even poor matches, because no minimum score is set (`min_similarity = 0`). **[VERIFY]**
- **Stale embeddings.** Editing a property's title or description does not update its embedding; you have to re-run the seed. **[MODEL]**
- **Public embed endpoint.** The `embed` function is reachable with the public key (needed because that key is not a JWT). It only accepts POST and up to 2,000 characters, but it has no rate limit. **[PLAN]**
- **Migration order.** The Sprint 5 migration filenames sort *before* the Sprint 4 ones they change. They were applied by hand in the right order; `supabase db push` on a fresh database would fail until they are renamed. **[PLAN]**

## 6. Re-run checklist

1. Supabase → Database → Extensions: `vector` is on. **[PLAN]**
2. SQL Editor: the `embedding` column is `vector(384)`, and `match_properties` exists. **[PLAN] [VERIFY]**
3. Supabase → Edge Functions: `embed` is deployed with Verify JWT **off**. **[PLAN]**
4. GitHub → Settings → Secrets → Actions has `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. The last one must be the **`sb_secret_…`** key, not the public one. **[VERIFY]**
5. GitHub → Actions → "Seed property embeddings" → Run workflow. Expect 8 `ok … (gte-small, 384 dims)` lines and a green run. **[VERIFY]**
6. Open `/search` signed out, click the "quiet cabin…" example, and check that the *Lakefront vacation cabin* is #1. **[VERIFY]**
7. Search with an empty box: you should see "Describe the kind of property you are looking for." **[VERIFY]**

## 7. Next actions (concrete)

1. **Grow the evaluation set.** Add a real downtown condo and a fourplex to `data/sample-properties.json`. Add their queries (requirements 2 and 5) to the verification table, with the expected #1 written down *before* running.
2. **Minimum score.** Once there are ~20+ rows, pick a `min_similarity` (start around 0.78 from the verification scores) so weak matches show "no good matches" instead of filler. Pass it from `searchProperties`; the SQL already supports it.
3. **Filters.** Add optional `property_type` and `state` parameters to `match_properties` (a plain `WHERE` before ranking), plus dropdowns on `/search`.
4. **Hybrid search.** Blend Postgres full-text rank with cosine similarity, so exact words like "condo" or a city name count without dominating.
5. **Re-embed on update.** After a catalog row's `title` or `description` changes, re-embed it (a database trigger that calls `embed`, or a small server function), so vectors never go stale.
6. **CI.** Add a GitHub Actions job on pull requests that runs `npm run typecheck`, `npm run build`, and the seed with `dry_run: true`. Separately, rename the Sprint 5 migrations so they sort after the Sprint 4 ones.
7. **Protect `embed`.** Add a rate limit, or check the caller in the function code, before the endpoint gets real traffic.

## 8. Open questions for a mentor

- Should sponsors' own properties ever be searchable (by the sponsor only, or by buyers once listed)? That decides whether and when their rows get embeddings.
- Is gte-small good enough, or is a larger model worth the cost? Changing the model means re-embedding everything and changing the 384 in all three places.
- Is leaving the `embed` endpoint reachable with the public key acceptable for a class demo, or should it move behind the app's server with its own secret now?
- How should we score search quality beyond "top-1 looks right"? For example, a fixed query list with expected top-3 checked in CI.
