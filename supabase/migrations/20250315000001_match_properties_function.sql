-- Sprint 5: cosine similarity search over the PREIshare sample catalog.
-- Contract: docs/embedding-data-model.md, docs/vector-search-learner-notes.md
-- Called from src/lib/property-search.ts as supabase.rpc('match_properties', ...).
--
-- Input:  query_embedding  vector(384) from gte-small (same model and size as properties.embedding)
--         match_count      how many results to return (clamped to 1–20, default 5)
--         min_similarity   optional floor; results below it are dropped (default 0 = keep all)
-- Output: one row per catalog property, best match first, with
--         similarity = 1 - cosine distance  (HIGHER = MORE SIMILAR; 1 = same direction)
-- Ranking rule: ORDER BY distance ASCENDING (embedding <=> query) is the same order as
-- similarity DESCENDING. The function sorts by distance and reports similarity, so the score's
-- name and the ordering always agree.
--
-- Safety: SECURITY INVOKER runs as the caller, so row-level security still applies (anon can
-- only see catalog rows). The function also filters sponsor_id IS NULL so a signed-in sponsor's
-- own private rows never appear in public search. search_path is empty and every object is
-- schema-qualified, so nothing on the caller's search_path can change its behavior.

create or replace function public.match_properties(
  query_embedding extensions.vector(384),
  match_count integer default 5,
  min_similarity double precision default 0
)
returns table (
  id uuid,
  title text,
  description text,
  city text,
  state text,
  property_type text,
  unit_count integer,
  status text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.title,
    p.description,
    p.city,
    p.state,
    p.property_type,
    p.unit_count,
    p.status,
    1 - (p.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.properties as p
  where p.sponsor_id is null          -- public catalog rows only
    and p.embedding is not null       -- not-yet-embedded rows are not searchable
    and 1 - (p.embedding operator(extensions.<=>) query_embedding) >= coalesce(min_similarity, 0)
  order by p.embedding operator(extensions.<=>) query_embedding asc   -- smallest distance first
  limit least(greatest(coalesce(match_count, 5), 1), 20);
$$;

comment on function public.match_properties(extensions.vector, integer, double precision) is
  'Top-K cosine search over PREIshare catalog properties. similarity = 1 - cosine distance (higher = more similar). Security invoker; RLS applies.';

revoke all on function public.match_properties(extensions.vector, integer, double precision) from public;
grant execute on function public.match_properties(extensions.vector, integer, double precision) to anon, authenticated;
