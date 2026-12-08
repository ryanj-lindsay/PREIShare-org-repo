-- Sprint 5: enable pgvector and get public.properties ready for semantic search.
-- Source of truth: docs/embedding-data-model.md   Plan and order: docs/pgvector-setup-plan.md
--
-- Ordering note: this filename (name fixed by the tutorial) sorts before the Sprint 4 migrations,
-- but it ALTERS the public.properties table they create, so it must be applied after them
-- (it was, in the Supabase SQL Editor). The guard below stops with a clear message otherwise.
-- Every statement is safe to re-run.

do $$
begin
  if to_regclass('public.properties') is null then
    raise exception 'public.properties not found: apply 20250321000000_sponsors_properties_rls.sql first (docs/pgvector-setup-plan.md)';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. pgvector: adds the "vector" column type and distance operators such as <=> (cosine distance).
--    Supabase keeps extensions in the "extensions" schema. This must run before any vector column.
-- ---------------------------------------------------------------------------
create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- 2. Text the search shows and embeds: "title" (renamed from Sprint 4's "name") and "description".
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'properties' and column_name = 'name'
  ) then
    alter table public.properties rename column name to title;
  end if;
end;
$$;

alter table public.properties
  add column if not exists description text
    check (description is null or char_length(description) <= 2000);

comment on column public.properties.title is
  'Property title shown as the search result heading; embedded together with the description.';
comment on column public.properties.description is
  'Full-sentence description shown as the result snippet; embedded together with the title.';

-- ---------------------------------------------------------------------------
-- 3. The embedding: 384 numbers from Supabase's gte-small model for "title, blank line, description".
--    Nullable so rows can exist before they are embedded; search skips rows without one.
-- ---------------------------------------------------------------------------
alter table public.properties
  add column if not exists embedding extensions.vector(384);

comment on column public.properties.embedding is
  'gte-small embedding (384 dims, normalized) of title + blank line + description. Compared with cosine distance (<=>). NULL = not embedded yet, not searchable.';

-- ---------------------------------------------------------------------------
-- 4. PREIshare sample catalog rows have no sponsor (sponsor_id IS NULL). Sponsors still cannot
--    create them: the Sprint 4 INSERT policy requires sponsor_id = auth.uid().
-- ---------------------------------------------------------------------------
alter table public.properties alter column sponsor_id drop not null;

comment on column public.properties.sponsor_id is
  'Owning sponsor (= auth.uid()). NULL marks a public, read-only PREIshare sample catalog row written only by the seed script.';

-- ---------------------------------------------------------------------------
-- 5. Anyone may read catalog rows; sponsor rows stay owner-only (Sprint 4 policies unchanged).
--    No insert/update/delete policy covers catalog rows, so the app cannot change them.
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can view PREIshare sample catalog properties" on public.properties;
create policy "Anyone can view PREIshare sample catalog properties"
  on public.properties
  for select
  to anon, authenticated
  using (sponsor_id is null);

grant select on table public.properties to anon;

-- No vector index yet: the sample catalog is ~10 rows, where an exact scan is instant and exact.
-- At scale: create index ... using hnsw (embedding extensions.vector_cosine_ops);

-- Verified after applying (Supabase SQL Editor): embedding column type = vector(384),
-- 5 policies on public.properties, pgvector 0.8.2 installed.
