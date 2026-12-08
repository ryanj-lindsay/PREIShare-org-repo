-- Sprint 4: property listings owned by sponsors, protected by row-level security.
-- Design: docs/data-model/property-listings-schema.md
-- Review and how to apply: docs/data-model/rls-policy-review.md

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table public.property_listings (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  title         text not null
                check (char_length(btrim(title)) between 3 and 120),
  address_line1 text not null
                check (char_length(btrim(address_line1)) between 1 and 200),
  city          text not null
                check (char_length(btrim(city)) between 1 and 100),
  state         text not null
                check (state ~ '^[A-Z]{2}$'),
  postal_code   text
                check (postal_code is null or postal_code ~ '^[0-9]{5}(-[0-9]{4})?$'),
  property_type text not null
                check (property_type in (
                  'single_family', 'multi_family', 'condo', 'townhouse',
                  'commercial', 'mixed_use', 'land'
                )),
  asking_price  bigint not null
                check (asking_price > 0),
  status        text not null default 'draft'
                check (status in (
                  'draft', 'in_review', 'active', 'under_contract', 'closed', 'withdrawn'
                )),
  description   text
                check (description is null or char_length(description) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.property_listings is
  'Property listings created by PREIshare sponsors. Each row belongs to one auth user (owner_id); RLS limits every operation to the owner.';

-- ---------------------------------------------------------------------------
-- Indexes: every query filters by owner; the list page sorts newest first.
-- ---------------------------------------------------------------------------
create index property_listings_owner_id_idx
  on public.property_listings (owner_id);

create index property_listings_owner_created_idx
  on public.property_listings (owner_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Keep updated_at current on every update.
-- ---------------------------------------------------------------------------
create or replace function public.set_property_listings_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger property_listings_set_updated_at
  before update on public.property_listings
  for each row
  execute function public.set_property_listings_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security: sponsors can only see and change their own rows.
-- ---------------------------------------------------------------------------
alter table public.property_listings enable row level security;

create policy "Sponsors can view their own listings"
  on public.property_listings
  for select
  to authenticated
  using (owner_id = (select auth.uid()));

create policy "Sponsors can create listings they own"
  on public.property_listings
  for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Sponsors can update their own listings"
  on public.property_listings
  for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Sponsors can delete their own listings"
  on public.property_listings
  for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Table privileges: signed-in users only. RLS still applies on top of these.
-- The anon role (logged-out visitors) gets nothing.
-- ---------------------------------------------------------------------------
revoke all on table public.property_listings from anon;
grant select, insert, update, delete on table public.property_listings to authenticated;
