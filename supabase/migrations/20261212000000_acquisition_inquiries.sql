-- Vehicle acquisition and dealer inquiries.
--
-- The business mainly buys vehicles, so inquiries now carry a category
-- (private sale, trade-in, dealer appraisal, ...) and a fuller set of
-- statuses. Older categories (sell, sourcing, contact, inquiry, report) stay
-- valid for history. `active` stays in lead_status but the next migration maps
-- it to `in_progress` and the admin no longer offers it.

alter type lead_source add value if not exists 'private_sale';
alter type lead_source add value if not exists 'trade_in';
alter type lead_source add value if not exists 'dealer_appraisal';
alter type lead_source add value if not exists 'aged_inventory';
alter type lead_source add value if not exists 'wholesale';
alter type lead_source add value if not exists 'dealer_relationship';

alter type lead_status add value if not exists 'under_review' after 'new';
alter type lead_status add value if not exists 'offer_made' after 'contacted';
alter type lead_status add value if not exists 'in_progress' after 'offer_made';
alter type lead_status add value if not exists 'completed' after 'in_progress';

alter table leads add column if not exists reference text;
alter table leads add column if not exists archived_at timestamptz;
alter table leads add column if not exists province text;
alter table leads alter column status set default 'new';

create unique index if not exists leads_reference_key on leads (reference) where reference is not null;
create index if not exists leads_created_at_idx on leads (created_at desc);
create index if not exists leads_archived_at_idx on leads (archived_at);

-- Photos a seller or dealer attached to an inquiry. The files live in the
-- private inquiry-photos bucket; only the server (service role) reads them
-- and hands admins short-lived signed links.
create table if not exists inquiry_photos (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads (id) on delete cascade,
  storage_path text not null unique,
  content_type text not null,
  size_bytes integer not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

create index if not exists inquiry_photos_lead_id_idx on inquiry_photos (lead_id);

alter table inquiry_photos enable row level security;

create policy "admins can read inquiry photos"
  on inquiry_photos for select
  to authenticated
  using (auth.role() = 'authenticated');

-- Private bucket: no storage.objects policies for anon or authenticated, so
-- nothing in it is readable or writable from the browser except through a
-- signed URL the server issued.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'inquiry-photos',
  'inquiry-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
