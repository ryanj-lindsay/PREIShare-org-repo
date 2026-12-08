# Vector Similarity Ranking — Learner Notes (Sprint 5)

My notes on how search results get ranked once properties have embeddings. Builds on `docs/semantic-search-requirements.md` (the example queries) and `docs/embeddings-learner-notes.md` (what an embedding is).

## Definition in plain language

**Vector similarity ranking** means: turn the buyer's search text into an embedding with the same model used for the properties, compare that **query embedding** with every **stored property embedding**, give each property a closeness score, and list properties from closest to farthest.

The comparison is about the angle between two lists of numbers (cosine). If two embeddings point in nearly the same direction, the texts mean nearly the same thing.

## The search flow, in order

1. **Query text:** the buyer types "quiet cabin near water with good rental upside."
2. **Query embedding:** the same model that embedded the properties turns that text into a list of numbers of the same length.
3. **Compare:** the database compares the query embedding with each stored property embedding (skipping properties that have no embedding yet).
4. **Score:** each comparison gives a number: a cosine *distance* (0 = same direction, 2 = opposite) or a *similarity* (1 − distance, so 1 = same meaning).
5. **Rank:** sort so the closest meaning comes first: distance ascending, or similarity descending.
6. **Top-K:** return only the best K results (for example the top 5), with their title, a description snippet, and the score.

## Keyword vs vector: a PREIshare example

Query: **"place to escape the city and fish on weekends"** (the keyword trap from the requirements).

- **Keyword search** looks for the words "escape," "city," "fish," "weekends." The lake cabin listing ("secluded A-frame on the lake shore, booked most summer weekends") only shares "weekends," and a downtown condo listing that mentions "city views" shares "city," so the condo can rank as high as the cabin, or above it. Keyword search matches spelling, not meaning.
- **Vector search** embeds the whole query. "Escape the city" and "fish" sit near "secluded," "lake," and "quiet" in meaning, so the cabin's embedding is closest and ranks first. The condo ranks low even though it contains "city."

## Worked ranking examples

**1. Clear winner:** query "walkable downtown condo near bars and restaurants"

| Property (summary) | Expected rank | Why |
| --- | --- | --- |
| Downtown condo steps from bars, live music, and restaurants | 1 | Nearly the same meaning: city center, nightlife, condo |
| Suburban family home with a fenced yard near schools | Low | Opposite lifestyle: quiet suburb, kids, yard |
| Lakeside cabin rental | Lowest | Rural, nature, no nightlife |

**2. Different words, same intent:** query "steady monthly income, several units"

| Property (summary) | Expected rank | Why |
| --- | --- | --- |
| Fully leased fourplex with long-term tenants | 1 | "Fully leased," "fourplex," "tenants" mean steady income from several units, though none of the query's words appear |
| Single-family starter home | Below the fourplex | One unit; income isn't its theme |
| Downtown condo | Below the fourplex | Lifestyle purchase, one unit |

If the fourplex does **not** come first here, something is wrong: different models, wrong text embedded, or the sort is backwards.

## Top-K and score direction

- **Top-K** is how many results we return (I'll start with 5). Vector search always returns *something*, even for nonsense queries, because some property is always "closest." K keeps the list short; a minimum score cutoff could be added later.
- **Know which way the score points before reading results:**
  - **Distance** (pgvector's `<=>` cosine distance): **lower is better**; sort ascending.
  - **Similarity** (`1 - distance`): **higher is better**; sort descending.
  - Mixing these up reverses the ranking, so the worst match shows first. The function's return column must say which one it is in its name.

## Questions I'll use to assess a `match_properties`-style function

1. Does it take a **query embedding** (a vector of the same dimension as the column), not raw text?
2. Does it compare against the stored `embedding` column with the **same metric** we chose (cosine `<=>`)?
3. Does it **skip rows with a null embedding**?
4. Is the **sort direction** right for the score it returns (distance ascending, or similarity descending), so the best match is first?
5. Does it **limit to top-K** with a parameter (e.g. `match_count`), with a sensible default?
6. Does it return **useful fields**: id, title, a description or snippet, location, and the score, with a name that says whether it's similarity or distance?
7. Does it respect the table's **row-level security** (runs as the caller, not as an all-powerful definer)?

## What these notes are not

This is conceptual. There is no schema or SQL here; the data model and setup plan come next, and the actual function is written and reviewed in the migration step.
