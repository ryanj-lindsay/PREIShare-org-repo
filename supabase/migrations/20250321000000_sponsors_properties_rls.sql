-- Sprint 4, Topic 2: sponsor profiles and sponsor-owned properties, protected by row-level security.
-- Design and RLS matrix: docs/data-model-and-rls-matrix.md
-- Requirements: docs/sponsor-auth-requirements.md
--
-- Note: this shares its version prefix with 20250321000000_property_listings.sql (both names
-- are fixed by the tutorials). Apply it in the Supabase SQL Editor; rename one file before
-- switching to `supabase db push`, which rejects duplicate versions.

-- ===========================================================================
-- sponsors: one profile row per auth user
-- ===========================================================================
create table public.sponsors (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  company_name text check (company_name is null or char_length(company_name) <= 120),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.sponsors is
  'PREIshare sponsor profile, one per auth user (id = auth.users.id). Created by a trigger on sign-up.';

-- ===========================================================================
-- properties: assets a sponsor owns or manages
-- ===========================================================================
create table public.properties (
  id            uuid primary key default gen_random_uuid(),
  sponsor_id    uuid not null default auth.uid()
                references public.sponsors (id) on delete cascade,
  name          text not null
                check (char_length(btrim(name)) between 3 and 120),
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
  unit_count    integer
                check (unit_count is null or unit_count between 1 and 10000),
  status        text not null default 'owned'
                check (status in ('acquiring', 'owned', 'renovating', 'stabilized', 'sold')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.properties is
  'Properties managed by PREIshare sponsors. sponsor_id is the owner (= auth.uid()); RLS limits every operation to the owner.';

create index properties_sponsor_id_idx on public.properties (sponsor_id);
create index properties_sponsor_created_idx on public.properties (sponsor_id, created_at desc);

-- ===========================================================================
-- Keep updated_at current on both tables.
-- ===========================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger sponsors_set_updated_at
  before update on public.sponsors
  for each row execute function public.set_updated_at();

create trigger properties_set_updated_at
  before update on public.properties
  for each row execute function public.set_updated_at();

-- ===========================================================================
-- Create a sponsors row for every new auth user, and backfill existing users.
-- security definer: runs with the function owner's rights so the auth service can insert the
-- profile; it only ever inserts the new user's own id.
-- ===========================================================================
create or replace function public.handle_new_sponsor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sponsors (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_sponsor() from public, anon, authenticated;

create trigger on_auth_user_created_create_sponsor
  after insert on auth.users
  for each row execute function public.handle_new_sponsor();

insert into public.sponsors (id)
select id from auth.users
on conflict (id) do nothing;

-- ===========================================================================
-- Row-level security
-- ===========================================================================
alter table public.sponsors enable row level security;
alter table public.properties enable row level security;

-- sponsors: own row only (no delete policy; rows go away with the auth user)
create policy "Sponsors can view their own profile"
  on public.sponsors for select to authenticated
  using (id = (select auth.uid()));

create policy "Sponsors can create their own profile"
  on public.sponsors for insert to authenticated
  with check (id = (select auth.uid()));

create policy "Sponsors can update their own profile"
  on public.sponsors for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- properties: own rows only, and the owner can never be another sponsor
create policy "Sponsors can view their own properties"
  on public.properties for select to authenticated
  using (sponsor_id = (select auth.uid()));

create policy "Sponsors can create properties they own"
  on public.properties for insert to authenticated
  with check (sponsor_id = (select auth.uid()));

create policy "Sponsors can update their own properties"
  on public.properties for update to authenticated
  using (sponsor_id = (select auth.uid()))
  with check (sponsor_id = (select auth.uid()));

create policy "Sponsors can delete their own properties"
  on public.properties for delete to authenticated
  using (sponsor_id = (select auth.uid()));

-- ===========================================================================
-- Table privileges: signed-in users only (RLS still applies); logged-out visitors get nothing.
-- ===========================================================================
revoke all on table public.sponsors from anon;
revoke all on table public.properties from anon;
grant select, insert, update on table public.sponsors to authenticated;
grant select, insert, update, delete on table public.properties to authenticated;
