# Semantic Search Verification Report (Sprint 5)

End-to-end check of **text → embedding → store → similarity rank → UI** for PREIshare, against the success criteria in `docs/semantic-search-requirements.md`. Run on 2026-12-08 against the **live Production deployment** (`https://vercel-app-psi-rouge.vercel.app`), not a local mock.

## What was checked, and how

| Layer | File(s) | How it was checked |
| --- | --- | --- |
| Schema | `supabase/migrations/20250315000000_enable_pgvector_properties.sql` | Applied in the Supabase SQL Editor; verification query returned `embedding_type = vector(384)`, 5 policies on `properties`, pgvector 0.8.2 |
| Search function | `supabase/migrations/20250315000001_match_properties_function.sql` | Applied; smoke test ran (0 rows before seeding, as expected) |
| Embedding provider | `supabase/functions/embed/index.ts`, `src/lib/embeddings/generate.ts` | Dashboard test request returned HTTP 200 with an embedding; the seed run logged `gte-small, 384 dims` for every row |
| Seed | `data/sample-properties.json`, `scripts/seed-property-embeddings.ts` | GitHub Actions workflow "Seed property embeddings", run #1 (re-run): **Success** |
| Search helper + API | `src/lib/property-search.ts`, `src/routes/api/properties/search.ts` | `POST /api/properties/search` from the Production site with each query below |
| UI | `src/routes/search.tsx` | Used `/search` on Production without signing in; clicked an example chip and looked at the rendered results |

## 1. Seed data and embeddings

- 8 catalog properties in `data/sample-properties.json`, each with a full-sentence description (longest 214 characters).
- The seed log shows `ok … (gte-small, 384 dims)` for all 8, then a successful upsert.
- A search with `limit: 8` returns **all 8** rows. `match_properties` only returns rows where `embedding is not null` and `sponsor_id is null`, so all 8 catalog rows have stored, non-empty embeddings.

## 2. Queries, top results, and judgments

Scores are the server's `similarity` (1 − cosine distance; higher = more similar), copied from the API response.

| # | Query | Top 3 (similarity) | Expected | Pass? |
| --- | --- | --- | --- | --- |
| R1 | quiet cabin near water with good rental upside | **Lakefront vacation cabin 0.866** · Ski-in ski-out mountain condo 0.844 · Family home near top-rated schools 0.822 | Lake/river cabin in the top 2 | **YES** (#1) |
| R2 | walkable downtown condo near bars and restaurants | **Main Street mixed-use building 0.862** · Ski-in ski-out mountain condo 0.849 · Downtown Class B office building 0.830 | City-center condo/loft near dining, not rural | **YES, with a caveat**: the catalog has no downtown condo; the best walkable, main-street property ranks #1, but the ski condo ranks #2 (see §4) |
| R3 | family home with a big yard near good schools | **Family home near top-rated schools 0.924** · Irrigated farmland 0.830 · Small-town fixer-upper 0.813 | Suburban house with yard near schools | **YES** (#1, clear margin) |
| R4 | **Keyword trap:** place to escape the city and fish on weekends | **Lakefront vacation cabin 0.816** · Small-town fixer-upper 0.790 · Family home 0.780 | Cabin near the top, ahead of downtown property | **YES**: cabin #1; Downtown Class B office ranks **#8 of 8 (0.755)** |
| R5 | steady monthly income, several units | **Main Street mixed-use building 0.823** (6 units) · Walk-to-campus student duplex 0.816 (2 units) · Irrigated farmland 0.805 | Multi-unit rental with stable tenants | **YES**: top two are the two multi-unit income properties |
| E1 | rental near the university for students | **Walk-to-campus student duplex 0.897** · Ski condo 0.824 · Family home 0.823 | Student duplex | **YES** |
| E2 | winter getaway close to the slopes | **Ski-in ski-out mountain condo 0.868** · Family home 0.790 · Lakefront cabin 0.788 | Ski condo | **YES** |
| E3 | office space for a small business downtown | **Downtown Class B office building 0.891** · Main Street mixed-use 0.840 · Ski condo 0.789 | Downtown office | **YES** |
| E4 | cheap house I can fix up and flip | **Small-town fixer-upper bungalow 0.867** · Family home 0.823 · Ski condo 0.798 | Fixer-upper | **YES** |
| E5 | land to grow crops | **Irrigated farmland with water shares 0.874** · Family home 0.787 · Fixer-upper 0.766 | Farmland | **YES** |

**Why R4 is the key evidence:** "escape the city and fish on weekends" shares no key words with "Lakefront vacation cabin … private dock … fishing" except "fishing/fish", and none with "lake," "cabin," or "water." The cabin still ranks first because gte-small places "getting away + fishing on weekends" near "lake cabin booked on summer weekends for boating and fishing" in meaning. The downtown office, the most "city" listing, ranks last.

## 3. Success criteria (from `docs/semantic-search-requirements.md`)

| Criterion | Result | Evidence |
| --- | --- | --- |
| ≥ 6 sample properties with full-sentence descriptions, each with a non-empty stored embedding | **PASS** | §1: 8 rows, all returned by a search that skips null embeddings |
| "quiet cabin near water…" returns the cabin in the top 2 | **PASS** | R1: #1 |
| Keyword trap returns a water/cabin property above the downtown property | **PASS** | R4: cabin #1, downtown office #8 |
| Each result shows title, description snippet, server similarity score, best-first | **PASS** | `/search` shows "1. Lakefront vacation cabin … score 0.866", then 0.844, 0.822, with a 180-character snippet; the page does no re-ranking |
| Empty search is rejected with a clear message | **PASS** | `POST` with `"   "` → **400** `empty_query` ("Describe the kind of property you are looking for."); the page shows the same message without calling the API |
| Works on live Production without signing in; no secret key in the browser | **PASS** | Ran signed out on Production; downloaded the page HTML and its JavaScript (~214 KB): no `sb_secret`, `service_role`, or `SERVICE_ROLE` anywhere. The embed call happens in the server route |
| Report records real queries, top results, and YES/NO | **PASS** | This document |

## 4. Refine cycle: what failed, why, and the fix

**Failure 1 (blocking): the first seed run failed.**
- Symptom: all 8 embeddings succeeded, then `Supabase upsert failed: 42501 permission denied for table properties`.
- Hypothesis checked first: missing table grants for `service_role`. Queried `information_schema.role_table_grants` for `service_role` on `public.properties`: it already had INSERT, SELECT, and UPDATE. **Rejected.**
- Most likely cause: the `SUPABASE_SERVICE_ROLE_KEY` repository secret held a key that maps to `anon` (the public key) rather than the secret key. `anon` only has SELECT (our migration grants that for public catalog reads), so the upsert was correctly denied. RLS and the grants did their job.
- Fix: replaced the secret with the project's `sb_secret_…` key (from Supabase → API Keys) and re-ran the workflow → **Success**. No code change was needed.
- Lesson: the script's error message was exact and the embeddings ran before any write, so the failure left no partial data.

**Weakness 2 (non-blocking): the property-type word pulls the ski condo up.**
- R2 ("walkable downtown **condo**…") ranks the *Ski-in ski-out mountain condo* #2 (0.849), above the downtown office. The shared word "condo" pulls it up even though "slopes" is the opposite of "walkable downtown." The ski condo also appears at #2–#3 in several unrelated queries.
- Scores are compressed (most between 0.75 and 0.93), which is normal for gte-small. Ranking is reliable; the raw score is not a confidence percentage.
- Not fixed this sprint, on purpose. Next steps, in order: (1) add a true downtown condo to the sample set, so R2 has a correct answer to find; (2) consider a `min_similarity` floor (the function already supports it) once there is more data to calibrate against; (3) hybrid keyword + vector ranking is out of scope per the requirements.

## 5. Not verified

- Behavior with hundreds or thousands of rows (no index; the requirements defer this).
- Re-embedding when a catalog row's text changes (out of scope; re-run the seed instead).
- Sponsor-owned properties are excluded from search by design (`sponsor_id is null` filter); they were not embedded.
