-- Listing SEO + AI tooling. Purely additive: no existing column, row, or
-- policy is changed or removed, so it is safe to apply to a live database
-- before or after the matching app deploy.

-- 1. Trim, kept separate from model so titles, slugs and structured data
--    can present "2023 Porsche 911 GT3 RS" without guessing where the model
--    name ends. Nullable: existing listings keep working unchanged.
alter table vehicles add column if not exists trim text;

-- 2. Old slug -> listing, so renaming a listing (year/make/model/trim fix)
--    301-redirects every URL that was already indexed or shared.
create table if not exists vehicle_slug_redirects (
  old_slug text primary key,
  vehicle_id uuid not null references vehicles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists vehicle_slug_redirects_vehicle_id_idx
  on vehicle_slug_redirects (vehicle_id);

alter table vehicle_slug_redirects enable row level security;

-- Redirect targets are resolved against `vehicles`, whose own RLS still
-- hides drafts, so exposing old slugs reveals nothing private.
drop policy if exists "public can read slug redirects" on vehicle_slug_redirects;
create policy "public can read slug redirects"
  on vehicle_slug_redirects for select
  to anon, authenticated
  using (true);

-- 3. AI usage log: one row per AI request, for rate limiting and cost
--    tracking. Stores no prompts, responses, or personal data.
create table if not exists ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null check (kind in ('vehicle_autofill', 'caption')),
  status text not null check (status in ('success', 'cached', 'error', 'rate_limited')),
  model text,
  input_tokens integer,
  output_tokens integer,
  web_searches integer,
  duration_ms integer,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists ai_requests_user_created_idx
  on ai_requests (user_id, created_at desc);

-- Service-role only (no policies): written and read by admin API routes.
alter table ai_requests enable row level security;

-- 4. Cache of validated vehicle specification lookups, keyed by the
--    normalised vehicle name, so re-running autofill for the same car
--    costs nothing.
create table if not exists ai_vehicle_cache (
  cache_key text primary key,
  payload jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

alter table ai_vehicle_cache enable row level security;

-- 5. Keep the DB-side fallback slug generator consistent with the app:
--    include trim when present, strip accents.
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;

create or replace function slugify(value text)
returns text
language sql
stable
set search_path = public, extensions
as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(trim(value))), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function set_vehicle_slug()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  base_slug text;
  candidate_slug text;
  suffix integer := 1;
begin
  if new.slug is not null and length(trim(new.slug)) > 0 then
    return new;
  end if;

  base_slug := slugify(concat_ws('-', new.year::text, new.make, new.model, nullif(trim(coalesce(new.trim, '')), '')));
  candidate_slug := base_slug;

  while exists (
    select 1 from vehicles
    where slug = candidate_slug and id is distinct from new.id
  ) loop
    suffix := suffix + 1;
    candidate_slug := base_slug || '-' || suffix;
  end loop;

  new.slug := candidate_slug;
  return new;
end;
$$;
