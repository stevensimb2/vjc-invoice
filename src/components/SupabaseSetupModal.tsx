import { useState } from 'react';
import { AlertTriangle, Check, Copy, Database, ExternalLink, HardDrive, X } from 'lucide-react';
import {
  DEFAULT_SUPABASE_URL,
  SUPABASE_BUCKET,
  SUPABASE_SQL_EDITOR_URL,
} from '../lib/supabase';
import type { DatabaseConnectionStatus } from '../types/document';

interface SupabaseSetupModalProps {
  isOpen: boolean;
  dbStatus: DatabaseConnectionStatus;
  onClose: () => void;
}

const ENV_TEMPLATE = `VITE_SUPABASE_URL=${DEFAULT_SUPABASE_URL}
VITE_SUPABASE_ANON_KEY=sb_publishable_GVWHrKDh9NYhjyzpIq7DHQ_tcjEWr7_
VITE_SUPABASE_BUCKET=${SUPABASE_BUCKET}`;

const SQL_SNIPPET = `-- 1. Storage bucket '${SUPABASE_BUCKET}'
insert into storage.buckets (id, name, public)
values ('${SUPABASE_BUCKET}', '${SUPABASE_BUCKET}', false)
on conflict (id) do nothing;

-- 2. Storage RLS policies (authenticated users only)
drop policy if exists "Allow public read on documents bucket" on storage.objects;
drop policy if exists "Allow public insert on documents bucket" on storage.objects;
drop policy if exists "Allow public update on documents bucket" on storage.objects;
drop policy if exists "Allow public delete on documents bucket" on storage.objects;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated read on documents bucket'
  ) then
    create policy "Allow authenticated read on documents bucket"
      on storage.objects for select to authenticated
      using (bucket_id = '${SUPABASE_BUCKET}');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated insert on documents bucket'
  ) then
    create policy "Allow authenticated insert on documents bucket"
      on storage.objects for insert to authenticated
      with check (bucket_id = '${SUPABASE_BUCKET}');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated update on documents bucket'
  ) then
    create policy "Allow authenticated update on documents bucket"
      on storage.objects for update to authenticated
      using (bucket_id = '${SUPABASE_BUCKET}');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Allow authenticated delete on documents bucket'
  ) then
    create policy "Allow authenticated delete on documents bucket"
      on storage.objects for delete to authenticated
      using (bucket_id = '${SUPABASE_BUCKET}');
  end if;
end $$;

-- 3. Customers table + initial seed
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
    select 1 from pg_policies where schemaname = 'public' and tablename = 'customers'
      and policyname = 'Allow authenticated access to customers'
  ) then
    create policy "Allow authenticated access to customers"
      on public.customers for all to authenticated
      using (true) with check (true);
  end if;
end $$;

insert into public.customers (name)
values ('PT. Mitra Natura Raya'), ('PPPSRS BOGOR VALLEY APARTMENT')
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
    select 1 from pg_policies where schemaname = 'public' and tablename = 'generated_documents'
      and policyname = 'Allow authenticated access to generated_documents'
  ) then
    create policy "Allow authenticated access to generated_documents"
      on public.generated_documents for all to authenticated
      using (true) with check (true);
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

notify pgrst, 'reload schema';`;

export function SupabaseSetupModal({ isOpen, dbStatus, onClose }: SupabaseSetupModalProps) {
  const [copiedKey, setCopiedKey] = useState<'env' | 'sql' | null>(null);

  if (!isOpen) return null;

  async function copyText(text: string, key: 'env' | 'sql') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="ui-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--shadow-float)]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-4">
          <div className="flex items-center gap-3">
            {dbStatus === 'connected' ? (
              <Database
                className="h-4 w-4 shrink-0"
                strokeWidth={1.5}
                style={{ color: 'var(--semantic-positive)' }}
              />
            ) : dbStatus === 'migration_required' ? (
              <AlertTriangle
                className="h-4 w-4 shrink-0"
                strokeWidth={1.5}
                style={{ color: 'var(--semantic-warning)' }}
              />
            ) : (
              <HardDrive className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            )}
            <div>
              <h3 className="text-[14px] font-medium text-[var(--text-primary)]">
                Database &amp; Storage Supabase (vjc-invoice)
              </h3>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                Status:{' '}
                {dbStatus === 'connected'
                  ? `Terhubung ke Supabase (bucket: ${SUPABASE_BUCKET})`
                  : dbStatus === 'migration_required'
                    ? 'Project Supabase terhubung — jalankan SQL di SQL Editor'
                    : 'Mode lokal (IndexedDB)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-[13px] text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-page)] p-3 leading-relaxed">
            <span className="max-w-md">
              Skema memakai kebijakan RLS <code className="font-mono text-[12px]">authenticated</code>{' '}
              untuk tabel <code className="font-mono text-[12px]">customers</code>,{' '}
              <code className="font-mono text-[12px]">generated_documents</code>, dan bucket{' '}
              <code className="font-mono text-[12px]">{SUPABASE_BUCKET}</code>.
            </span>
            <a
              href={SUPABASE_SQL_EDITOR_URL}
              target="_blank"
              rel="noreferrer"
              className="ui-transition inline-flex h-8 shrink-0 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
            >
              <span>Buka SQL Editor</span>
              <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            </a>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-[12px] font-medium text-[var(--text-secondary)]">
                1. SQL schema (supabase/schema.sql)
              </h4>
              <button
                type="button"
                onClick={() => copyText(SQL_SNIPPET, 'sql')}
                className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
              >
                {copiedKey === 'sql' ? (
                  <>
                    <Check
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.5}
                      style={{ color: 'var(--semantic-positive)' }}
                    />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                    <span>Salin SQL</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-52 overflow-auto rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-sunken)] p-3 font-mono text-[12px] text-[var(--text-primary)]">
              <code>{SQL_SNIPPET}</code>
            </pre>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-[12px] font-medium text-[var(--text-secondary)]">
                2. Environment variables (.env.local &amp; Vercel)
              </h4>
              <button
                type="button"
                onClick={() => copyText(ENV_TEMPLATE, 'env')}
                className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98]"
              >
                {copiedKey === 'env' ? (
                  <>
                    <Check
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.5}
                      style={{ color: 'var(--semantic-positive)' }}
                    />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                    <span>Salin .env</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-sunken)] p-3 font-mono text-[12px] text-[var(--text-primary)]">
              <code>{ENV_TEMPLATE}</code>
            </pre>
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--hairline)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="ui-transition inline-flex h-8 items-center rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[12px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98]"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
