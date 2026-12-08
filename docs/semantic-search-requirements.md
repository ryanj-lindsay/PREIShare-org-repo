# PREIshare Semantic Property Search — Requirements Brief (Sprint 5)

Author: Ryan Lindsay
Sprint 5 — Introduction to embeddings and pgvector storage for property search

## Problem

Buyers describe what they want in their own words: "quiet cabin near water with good rental upside." Keyword search only finds listings that contain those exact words. A listing that says "secluded A-frame on the lake shore, booked most summer weekends" is exactly what that buyer means, yet it shares almost no words with the query, so keyword search misses it or ranks it below a listing that merely repeats "quiet" or "water."

Semantic search compares **meaning** instead of words. Each property description and each search phrase is turned into an embedding (a list of numbers that captures meaning), and properties whose meaning is closest to the query rank first. This sprint builds a small, demonstrable slice of that for PREIshare.

## Actors

| Actor | Wants |
| --- | --- |
| Buyer / investor | Type a natural-language description of the property they want and see the closest matches first, without guessing the right keywords |
| PREIshare builder / operator (Ryan and the team) | Load sample properties, generate and store their embeddings, check that ranking makes sense, and explain to stakeholders why a result ranked where it did |

Sponsors (Sprint 4) keep managing their own private properties; this sprint does not change who can edit what.

## Example queries and what a good top result looks like

| # | Query (natural language) | Why keywords struggle | A good top result |
| --- | --- | --- | --- |
| 1 | "quiet cabin near water with good rental upside" | Matching listings may say "secluded," "lake," "A-frame," "booked summers," never "quiet cabin" or "rental upside" | A small lakeside or riverside cabin described as peaceful and popular with vacation renters |
| 2 | "walkable downtown condo near bars and restaurants" | Listings may say "urban loft," "nightlife," "steps from Main Street" | A city-center condo or loft close to dining and nightlife, not a rural property |
| 3 | "family home with a big yard near good schools" | Listings may say "fenced backyard," "cul-de-sac," "top-rated elementary" | A suburban single-family house with outdoor space in a school-friendly neighborhood |
| 4 | **Keyword trap:** "place to escape the city and fish on weekends" | Contains none of the words "cabin," "lake," or "water," so pure keyword matching finds nothing useful | The same lakeside cabin as query 1 should rank near the top, ahead of downtown condos |
| 5 | "steady monthly income, several units" | Listings may say "fourplex," "fully leased," "multi-family" | A multi-unit rental building with stable tenants |

## In scope (this sprint)

- Understanding embeddings and similarity ranking well enough to review agent output (learner notes).
- A data model for property text plus an embedding column, stored in Supabase PostgreSQL with the pgvector extension.
- A small seed set of sample properties with full-sentence descriptions and stored embeddings.
- A similarity search function in the database and a TypeScript helper that embeds the query and returns ranked matches.
- A minimal search API route and a simple search page anyone can try.
- An end-to-end verification report and a handoff.

## Out of scope (not this sprint)

- Maps, photos, filters (price, beds, location radius), sorting controls, pagination.
- Sign-in or permission changes, payments, saved searches, alerts.
- Hybrid keyword + vector ranking, re-ranking models, personalization.
- Production-scale embedding operations: background jobs, automatic re-embedding when a property changes, embedding every sponsor property.
- Vector indexes tuned for large data (the sample set is tiny).

## Success criteria

- [ ] At least 6 sample properties with full-sentence descriptions exist in the database, each with a non-empty stored embedding.
- [ ] Searching "quiet cabin near water with good rental upside" returns the lakeside/riverside cabin-style property in the top 2.
- [ ] The keyword-trap query (#4) returns a water/cabin property above the downtown condo, even though it shares no key words with it.
- [ ] Each result shows its title, a description snippet, and a similarity score from the server, in best-first order.
- [ ] An empty search is rejected with a clear message instead of returning results.
- [ ] The search page works on the live Production site without signing in, and no secret key reaches the browser.
- [ ] A verification report records real queries, their top results, and a YES/NO judgment for each.

## Open questions and assumptions (decided in later steps)

- **Embedding model and dimension:** which model creates the vectors, and how many numbers each vector has. Query and stored vectors must use the same one. (Data model step.)
- **Distance metric:** cosine distance vs. other options, and whether the score shown is a similarity (higher is better) or a distance (lower is better). (Similarity notes and setup plan.)
- **Which text is embedded:** title only, or title plus description. (Data model step.)
- **Where generation runs:** in a server route, a database function, or a hosted function, without exposing secrets. (Setup plan.)
- **How many results to return** (top-K) and whether a minimum score cutoff is needed.
