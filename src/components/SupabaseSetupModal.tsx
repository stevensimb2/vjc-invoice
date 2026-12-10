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

-- 2. Storage RLS policies
drop policy if exists "Allow public read on documents bucket" on storage.objects;
create policy "Allow public read on documents bucket"
  on storage.objects for select to anon, authenticated
  using (bucket_id = '${SUPABASE_BUCKET}');

drop policy if exists "Allow public insert on documents bucket" on storage.objects;
create policy "Allow public insert on documents bucket"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = '${SUPABASE_BUCKET}');

drop policy if exists "Allow public update on documents bucket" on storage.objects;
create policy "Allow public update on documents bucket"
  on storage.objects for update to anon, authenticated
  using (bucket_id = '${SUPABASE_BUCKET}');

drop policy if exists "Allow public delete on documents bucket" on storage.objects;
create policy "Allow public delete on documents bucket"
  on storage.objects for delete to anon, authenticated
  using (bucket_id = '${SUPABASE_BUCKET}');

-- 3. Customers table + initial seed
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
  on public.customers for all to anon, authenticated
  using (true) with check (true);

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
  on public.generated_documents for all to anon, authenticated
  using (true) with check (true);`;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:border dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            {dbStatus === 'connected' ? (
              <Database className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : dbStatus === 'migration_required' ? (
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            ) : (
              <HardDrive className="h-5 w-5 text-slate-500" />
            )}
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Database &amp; Storage Supabase (vjc-invoice)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Status:{' '}
                {dbStatus === 'connected'
                  ? `Terhubung penuh ke Supabase (bucket: ${SUPABASE_BUCKET})`
                  : dbStatus === 'migration_required'
                    ? 'Project Supabase terhubung — tinggal jalankan SQL di SQL Editor'
                    : 'Local Mode (IndexedDB fallback)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5 text-sm text-slate-700 dark:text-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs leading-relaxed text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200">
            <span className="max-w-md">
              Salin SQL di bawah lalu klik <strong>Buka Supabase SQL Editor</strong> dan
              tekan <strong>Run</strong> untuk membuat tabel <code>customers</code>,{' '}
              <code>generated_documents</code>, dan bucket <code>documents</code>.
            </span>
            <a
              href={SUPABASE_SQL_EDITOR_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1d1478] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <span>Buka Supabase SQL Editor</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. SQL Schema (supabase/schema.sql)
              </h4>
              <button
                type="button"
                onClick={() => copyText(SQL_SNIPPET, 'sql')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedKey === 'sql' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy SQL</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-60 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100 dark:bg-slate-950">
              <code>{SQL_SNIPPET}</code>
            </pre>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Environment Variables (.env.local &amp; Vercel)
              </h4>
              <button
                type="button"
                onClick={() => copyText(ENV_TEMPLATE, 'env')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedKey === 'env' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy .env</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100 dark:bg-slate-950">
              <code>{ENV_TEMPLATE}</code>
            </pre>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#1d1478] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#170f61] dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
