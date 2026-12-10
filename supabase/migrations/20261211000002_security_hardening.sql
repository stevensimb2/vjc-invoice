-- Vens Jaya Computindo (VJC) Document Generator — Non-Destructive Security Hardening Migration
-- Applied live via Supabase MCP (`security_hardening`).
-- Hardens storage bucket visibility/MIME/size limits, introduces an allow-listed staff table
-- (`public.authorized_users`), tightens existing RLS policies in-place without dropping them,
-- enforces `created_by` attribution via trigger, enforces race-safe server-side normalized
-- `doc_number` uniqueness without breaking legacy records, and revokes all `anon` table grants.

-- 1. Enforce private 'documents' bucket with strict PDF MIME allowlist and 10 MB size limit
insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('documents', 'documents', false, array['application/pdf'], 10485760)
on conflict (id) do update
  set public = false,
      allowed_mime_types = excluded.allowed_mime_types,
      file_size_limit = excluded.file_size_limit;

-- 2. Admin-managed allowlist of authorized VJC staff users (defense-in-depth against open self-signup)
create table if not exists public.authorized_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.authorized_users enable row level security;

revoke all on table public.authorized_users from anon;
revoke all on table public.authorized_users from authenticated;
grant select on table public.authorized_users to authenticated;
grant all on table public.authorized_users to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'authorized_users'
      and policyname = 'Allow users to read own authorization'
  ) then
    create policy "Allow users to read own authorization"
      on public.authorized_users
      for select
      to authenticated
      using (user_id = auth.uid());
  end if;
end $$;

-- Backfill existing non-anonymous users so active staff retain access immediately
insert into public.authorized_users (user_id, email)
select id, email
from auth.users
where coalesce((raw_app_meta_data ->> 'is_anonymous')::boolean, false) = false
on conflict (user_id) do nothing;

-- Helper function checked by all RLS policies (rejects anonymous JWTs and unlisted accounts)
create or replace function public.is_authorized_user()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    auth.uid() is not null
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (
      select 1
      from public.authorized_users au
      where au.user_id = auth.uid()
    );
$$;

revoke all on function public.is_authorized_user() from public;
grant execute on function public.is_authorized_user() to authenticated;

-- 3. Tighten existing storage.objects policies in-place without dropping policies
alter policy "Allow authenticated read on documents bucket"
  on storage.objects
  using (bucket_id = 'documents' and public.is_authorized_user());

alter policy "Allow authenticated insert on documents bucket"
  on storage.objects
  with check (bucket_id = 'documents' and public.is_authorized_user());

alter policy "Allow authenticated update on documents bucket"
  on storage.objects
  using (bucket_id = 'documents' and public.is_authorized_user())
  with check (bucket_id = 'documents' and public.is_authorized_user());

alter policy "Allow authenticated delete on documents bucket"
  on storage.objects
  using (bucket_id = 'documents' and public.is_authorized_user());

-- 4. Enforce created_by attribution on INSERT and preserve it on UPDATE
create or replace function public.enforce_created_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;

create or replace trigger trg_customers_enforce_created_by
  before insert or update on public.customers
  for each row
  execute function public.enforce_created_by();

create or replace trigger trg_generated_documents_enforce_created_by
  before insert or update on public.generated_documents
  for each row
  execute function public.enforce_created_by();

-- 5. Tighten existing RLS policies on public.customers and public.generated_documents in-place
alter policy "Allow authenticated access to customers"
  on public.customers
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

alter policy "Allow authenticated access to generated_documents"
  on public.generated_documents
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

-- 6. Server-side normalized doc_number uniqueness (preserves legacy historical duplicates)
alter table public.generated_documents
  add column if not exists normalized_doc_number text
  generated always as (upper(regexp_replace(trim(doc_number), '\s+', '', 'g'))) stored;

create index if not exists idx_generated_documents_normalized_doc_number
  on public.generated_documents (normalized_doc_number);

create or replace function public.enforce_unique_doc_number()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  norm text;
begin
  norm := upper(regexp_replace(trim(new.doc_number), '\s+', '', 'g'));
  if norm = '' then
    return new;
  end if;

  if tg_op = 'UPDATE' and norm = upper(regexp_replace(trim(old.doc_number), '\s+', '', 'g')) then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext('vjc_doc_number:' || norm));

  if exists (
    select 1
    from public.generated_documents gd
    where gd.normalized_doc_number = norm
      and (tg_op = 'INSERT' or gd.id <> new.id)
  ) then
    raise exception 'Duplicate document number: %', new.doc_number
      using errcode = '23505';
  end if;

  return new;
end;
$$;

create or replace trigger trg_generated_documents_unique_doc_number
  before insert or update of doc_number on public.generated_documents
  for each row
  execute function public.enforce_unique_doc_number();

-- 7. Explicitly revoke anon table privileges and ensure authenticated/service_role grants
grant usage on schema public to authenticated, service_role;

revoke all on table public.customers from anon;
revoke all on table public.generated_documents from anon;

grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.generated_documents to authenticated;

grant all on table public.customers to service_role;
grant all on table public.generated_documents to service_role;

notify pgrst, 'reload schema';
