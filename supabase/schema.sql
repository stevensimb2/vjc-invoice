-- Vens Jaya Computindo (VJC) Document Generator — Authenticated Database & Storage Schema
-- Project: vjc-invoice (jtylhkljdtdveakpopaa)

-- 1. Storage bucket for generated PDFs
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- 2. Storage RLS policies for the 'documents' bucket (authenticated users only)
drop policy if exists "Allow public read on documents bucket" on storage.objects;
drop policy if exists "Allow public insert on documents bucket" on storage.objects;
drop policy if exists "Allow public update on documents bucket" on storage.objects;
drop policy if exists "Allow public delete on documents bucket" on storage.objects;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated read on documents bucket'
  ) then
    create policy "Allow authenticated read on documents bucket"
      on storage.objects for select
      to authenticated
      using (bucket_id = 'documents');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated insert on documents bucket'
  ) then
    create policy "Allow authenticated insert on documents bucket"
      on storage.objects for insert
      to authenticated
      with check (bucket_id = 'documents');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated update on documents bucket'
  ) then
    create policy "Allow authenticated update on documents bucket"
      on storage.objects for update
      to authenticated
      using (bucket_id = 'documents');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated delete on documents bucket'
  ) then
    create policy "Allow authenticated delete on documents bucket"
      on storage.objects for delete
      to authenticated
      using (bucket_id = 'documents');
  end if;
end $$;

-- 3. Customers directory table (selectable & creatable from editor/overview)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text generated always as (lower(trim(name))) stored,
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customers
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

drop policy if exists "Allow anon access to customers" on public.customers;

create unique index if not exists idx_customers_normalized_name
  on public.customers (normalized_name);

alter table public.customers enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'customers'
      and policyname = 'Allow authenticated access to customers'
  ) then
    create policy "Allow authenticated access to customers"
      on public.customers
      for all
      to authenticated
      using (true)
      with check (true);
  end if;
end $$;

-- Seed initial customers from the VJC Word templates
insert into public.customers (name)
values
  ('PT. Mitra Natura Raya'),
  ('PPPSRS BOGOR VALLEY APARTMENT')
on conflict (normalized_name) do nothing;

-- 4. Generated documents metadata table
create table if not exists public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null check (doc_type in ('penawaran', 'invoice', 'surat_jalan')),
  doc_number text not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  doc_date date not null,
  grand_total numeric,
  file_path text not null unique,
  file_name text not null,
  file_size bigint not null default 0,
  payload jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.generated_documents
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

drop policy if exists "Allow anon access to generated_documents" on public.generated_documents;

create index if not exists idx_generated_documents_created_at
  on public.generated_documents (created_at desc);

create index if not exists idx_generated_documents_type_date
  on public.generated_documents (doc_type, doc_date);

create index if not exists idx_generated_documents_customer_id
  on public.generated_documents (customer_id);

alter table public.generated_documents enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'generated_documents'
      and policyname = 'Allow authenticated access to generated_documents'
  ) then
    create policy "Allow authenticated access to generated_documents"
      on public.generated_documents
      for all
      to authenticated
      using (true)
      with check (true);
  end if;
end $$;

-- 5. Explicit schema & table privileges
grant usage on schema public to authenticated, service_role;

revoke all on table public.customers from anon;
revoke all on table public.generated_documents from anon;

grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.generated_documents to authenticated;

grant all on table public.customers to service_role;
grant all on table public.generated_documents to service_role;

-- 6. Lightweight read-only keepalive RPC (prevents free-tier auto-pausing)
create or replace function public.keepalive()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now();
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

notify pgrst, 'reload schema';
