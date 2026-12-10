-- Vens Jaya Computindo (VJC) Document Generator — Initial Database & Storage Schema
-- Project: vjc-invoice (jtylhkljdtdveakpopaa)

-- 1. Storage bucket for generated PDFs
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- 2. Storage RLS policies for the 'documents' bucket
drop policy if exists "Allow public read on documents bucket" on storage.objects;
create policy "Allow public read on documents bucket"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'documents');

drop policy if exists "Allow public insert on documents bucket" on storage.objects;
create policy "Allow public insert on documents bucket"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'documents');

drop policy if exists "Allow public update on documents bucket" on storage.objects;
create policy "Allow public update on documents bucket"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'documents');

drop policy if exists "Allow public delete on documents bucket" on storage.objects;
create policy "Allow public delete on documents bucket"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'documents');

-- 3. Customers directory table (selectable & creatable from editor/overview)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text generated always as (lower(trim(name))) stored,
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_customers_normalized_name
  on public.customers (normalized_name);

alter table public.customers enable row level security;

drop policy if exists "Allow anon access to customers" on public.customers;
create policy "Allow anon access to customers"
  on public.customers
  for all
  to anon, authenticated
  using (true)
  with check (true);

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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_generated_documents_created_at
  on public.generated_documents (created_at desc);

create index if not exists idx_generated_documents_type_date
  on public.generated_documents (doc_type, doc_date);

create index if not exists idx_generated_documents_customer_id
  on public.generated_documents (customer_id);

alter table public.generated_documents enable row level security;

drop policy if exists "Allow anon access to generated_documents" on public.generated_documents;
create policy "Allow anon access to generated_documents"
  on public.generated_documents
  for all
  to anon, authenticated
  using (true)
  with check (true);
