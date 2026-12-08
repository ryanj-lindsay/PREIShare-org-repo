# Embeddings — Learner Notes (Sprint 5)

My notes on what an embedding is, written so I can review the agent's embedding code later. Builds on `docs/semantic-search-requirements.md`.

## What an embedding is

An embedding is **a list of numbers that represents what a piece of text means**. A model reads a sentence and outputs, for example, 384 numbers. Sentences that mean similar things get lists of numbers that are close to each other, even when they use different words.

What it is **not**:
- It is not a list of keywords pulled from the text.
- It is not the original sentence saved somewhere. You cannot read the description back out of the numbers.
- It is not a score by itself. One embedding alone says nothing; it is only useful when compared with another embedding from the **same** model.

Think of it like GPS coordinates for meaning: "secluded lake cabin" and "quiet A-frame on the water" land in the same neighborhood; "downtown loft above a nightclub" lands across town.

## PREIshare examples

**Should be close (different words, same idea):**
- A: "Secluded two-bedroom A-frame on the lake shore, booked most summer weekends by vacation renters."
- B: "Quiet cabin right by the water, popular as a short-term rental."

They share almost no important words ("A-frame" vs "cabin," "lake shore" vs "by the water," "booked … renters" vs "short-term rental"), but they describe the same kind of property, so their embeddings should be close.

**Should be far (contrast):**
- C: "Fourth-floor downtown condo steps from bars, live music, and late-night restaurants."

C is about city nightlife, the opposite feel from A, so its embedding should be far from A and B.

## Generation vs storage

These are two separate jobs, often done in different places:

| | Generation | Storage |
| --- | --- | --- |
| What happens | A model turns text into a vector (the list of numbers) | The database saves that vector next to the property row |
| Who does it | An embedding model (a hosted model/API or a function that runs one) | Postgres with the pgvector extension (`vector(N)` column) |
| Input → output | Text → array of N numbers | Array of N numbers → saved in the `embedding` column |
| When | When a property is seeded or changed, and again for every search query | Once per property (and again if its text changes) |
| Can fail because | Empty text, model/API down, wrong model | Wrong length for the column, missing row, permissions |

`INSERT` does not create an embedding. Something has to generate the numbers first; the database only stores them.

## Misconceptions to watch for in agent code

1. **Mixed dimensions:** a column defined as `vector(384)` but code generating 1,536-number vectors (or the other way round). Every vector, stored or query, must have exactly the same length.
2. **Mixing models:** properties embedded with one model and queries embedded with another. Even with the same length, the numbers would not be comparable.
3. **Keyword thinking:** code that searches the description with `LIKE '%cabin%'` and calls it semantic search, or that only embeds a few keywords instead of the full description.
4. **Confusing generate with INSERT:** writing the description text into the embedding column, or expecting the database to embed text automatically.
5. **Embedding different text each time:** seeding with "title + description" but re-embedding later with description only, so similar rows drift apart.
6. **Empty text:** sending an empty string to the model and storing a meaningless vector.

## 60-second explanation for a teammate

"Our search works by meaning, not exact words. When we add a property, a model reads its title and description and turns them into a list of 384 numbers, an embedding, which is like a location on a map of meanings. We save that list in the database next to the property. When a buyer types a search, we turn their words into a list of numbers with the same model and ask the database which properties are closest on that map. So 'quiet cabin near water' can find a listing that says 'secluded lake A-frame,' even though the words don't match."

## Open questions (next step)

- How exactly is "closeness" measured between two lists of numbers, and is a bigger number better or worse?
- How many results should we return, and should we drop results that aren't close enough?
- How do we explain to a stakeholder why one property ranked above another?
