# Threat model: VJC Document Generator
<!-- threat-model-format: 1 -->

## System
VJC Document Generator is a React + TypeScript + Vite single-page application deployed on Vercel (`vercel.json`) with a Supabase backend (Auth, Postgres via PostgREST, and Storage) and one Vercel serverless cron endpoint (`api/keepalive.ts`). It generates, previews, and stores A4 PDF business documents (Penawaran, Invoice, Surat Jalan) and a customer directory for Vens Jaya Computindo (single-organization internal tool, assumed). Tests (`src/**/__tests__/**`), standalone CLI tooling (`scripts/keepalive.ts`), and local schema documentation (`supabase/schema.sql`) do not ship in the Vercel static bundle, though `supabase/migrations/**` defines the live database policies.

## Principals
- P1 Unauthenticated internet user: Anyone on the public internet reaching the Vercel deployment, `/api/keepalive`, or the public Supabase project URL with the embedded publishable key. Controls: HTTP requests, headers, query parameters, login form inputs, and direct Supabase REST/Auth/Storage requests using the publishable key. Trusted for: nothing (may invoke `public.keepalive()` RPC and Supabase Auth endpoints).
- P2 Authenticated VJC user: A user holding a valid Supabase Auth session (`authenticated` role). Controls: customer records, document metadata, line-item amounts/text, document numbers, file names/paths, and PDF blobs uploaded to Supabase Storage or IndexedDB. Trusted for: creating, reading, updating, and deleting shared VJC customers and documents within the organization (assumed single-tenant shared workspace).
- P3 Vercel Cron / operator: Scheduled Vercel Cron runner calling `/api/keepalive` with `Authorization: Bearer <CRON_SECRET>` (assumed configured in Vercel) and repository/Supabase operators running migrations or `scripts/keepalive.ts`. Controls: deployment environment variables (`CRON_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`) and database schema. Trusted for: infrastructure configuration and keeping Supabase active.

## Assets
- A1 Business documents and PDFs (`public.generated_documents`, `storage.objects` in bucket `documents`): Financial quotes, invoices, delivery notes, and pricing terms; unauthorized access leaks confidential commercial data, and unauthorized modification/deletion corrupts billing records.
- A2 Customer directory (`public.customers`): Customer contact details (name, address, phone, email, notes); unauthorized read leaks PII/business contacts, unauthorized write corrupts invoices.
- A3 User sessions and credentials (Supabase Auth sessions, `CRON_SECRET`): Compromise grants full access to A1/A2 or cron invocation.
- A4 Document integrity and numbering: Accurate totals, tax/terbilang calculations, and non-conflicting document numbers.
- A5 Browser execution context of P2: DOM, Supabase session tokens stored in browser storage, and local IndexedDB fallback (`localBucketDb.ts`).

## Wanted
- W1 Unauthenticated read, write, or deletion of documents, PDFs, or customer records via Supabase RLS, Storage policies, or API endpoints (assumed). Where: S1, S2, S3. Why: Protects confidential commercial and customer data from public internet actors.
- W2 Authentication bypass, unauthorized account creation/self-signup exposure, or session leakage (assumed). Where: S1, S2. Why: Any authenticated account gains full access to all VJC records.
- W3 Cross-site scripting, unsafe DOM/file handling, or unsafe PDF/download generation affecting P2's browser session (assumed). Where: S3, S4. Why: Compromise of P2's browser yields full authenticated Supabase access.
- W4 Authorization or SSRF/injection flaws in the Vercel keepalive endpoint or operator script (assumed). Where: S1. Why: Server-side endpoint handles deployment secrets and outbound HTTP requests.
- W5 Storage path traversal, arbitrary object overwrite/deletion, or cross-bucket access in Supabase Storage or local IndexedDB fallback (assumed). Where: S2, S3. Why: Prevents corrupting or overwriting unrelated stored PDFs.

## Not wanted
<!-- Intentionally empty for initial draft; owners should add accepted risks or out-of-scope classes after review. -->

## Validation
- V1 Every finding must name the lower-trust principal (P1 or P2), the concrete input or request path, the file and line numbers in the repository, and the security boundary violated.
- V2 Findings relying on Supabase dashboard settings (such as Auth self-signup configuration, email confirmation, or Vercel `CRON_SECRET` provisioning) that are not in source must be reported as needing owner verification rather than assumed vulnerable.

## Surfaces
### S1 Serverless Cron & Operator Scripts
- paths: `api/**`, `scripts/**`, `vercel.json`
- reached by: P1, P3
- input: HTTP GET requests and `Authorization` header to `/api/keepalive` (P1/P3); CLI arguments and `.env` / process environment variables in `scripts/keepalive.ts` (P3).
- invariants:
  - I1 `/api/keepalive` fails closed (HTTP 500) when `CRON_SECRET` is unset or empty, and verifies `Authorization: Bearer ${cronSecret}` in constant time via SHA-256 + `timingSafeEqual` before calling Supabase. Enforced: `api/keepalive.ts` `GET`, `constantTimeEquals`.
  - I2 The `public.keepalive()` RPC is read-only (`returns timestamptz`, `select now()`), executes with `set search_path = ''`, and exposes no table rows. Enforced: `supabase/migrations/20261211000001_add_keepalive_rpc.sql` `public.keepalive`.
- sinks: Outbound `fetch` to `${supabaseUrl}/rest/v1/rpc/keepalive`, HTTP JSON error responses returning upstream body text, local `.env` file parsing.

### S2 Supabase Database, RLS & Storage Policies
- paths: `supabase/**`
- reached by: P1, P2
- input: PostgREST table/RPC queries and Storage API requests authenticated with `anon` or `authenticated` JWTs.
- invariants:
  - I3 Row Level Security is enabled on `public.customers`, `public.generated_documents`, and `public.authorized_users`; DML policies require `public.is_authorized_user()` (rejecting anonymous JWTs and unlisted self-registered accounts), enforce `created_by = auth.uid()` on INSERT, preserve `created_by` via `public.preserve_created_by()` on UPDATE, and enforce normalized `doc_number` uniqueness. Enforced: `supabase/migrations/20261211000002_security_hardening.sql` `is_authorized_user`, `preserve_created_by`, `idx_generated_documents_normalized_doc_number`.
  - I4 `anon` table privileges on `public.customers`, `public.generated_documents`, and `public.authorized_users` are revoked; only `authenticated` and `service_role` hold DML grants. Enforced: `supabase/migrations/20261211000002_security_hardening.sql`, `supabase/schema.sql`.
  - I5 The `documents` storage bucket is forced private (`public = false`) with `allowed_mime_types = array['application/pdf']` and `file_size_limit = 10485760` on conflict, and `storage.objects` policies apply only to `public.is_authorized_user()` for `bucket_id = 'documents'`. Enforced: `supabase/migrations/20261211000002_security_hardening.sql`, `supabase/schema.sql`.
- sinks: SQL DML on `public.customers`, `public.generated_documents`, `storage.objects`, and `public.keepalive()` RPC execution.

### S3 Browser Auth, Data Services & Local Fallback
- paths: `src/hooks/**`, `src/lib/**`, `src/utils/**`, `src/types/**`, `src/data/**`
- reached by: P1, P2
- input: Email/password credentials, Supabase query/storage responses, customer and document form fields, and IndexedDB records.
- invariants:
  - I6 Browser authentication delegates credential verification to `supabase.auth.signInWithPassword`, falls back to local sign-out on remote logout failure, and purges local IndexedDB fallback data (`vjc-pdf-bucket`) on sign-out. Enforced: `src/hooks/useAuth.ts` `useAuth`, `src/lib/localBucketDb.ts` `clearLocalBucketData`.
  - I7 PDF generation runs client-side via `jsPDF` and `jspdf-autotable` using static bundled assets from `/assets/` and `/fonts/`; downloaded blobs are verified for `%PDF-` magic bytes and re-wrapped as `application/pdf`, and download filenames are sanitized to `.pdf`. Enforced: `src/lib/pdfGenerator.ts` `loadBrowserPdfAssets`, `src/lib/storageService.ts` `fetchDocumentBlob`, `src/utils/formatters.ts` `validateAndNormalizePdfBlob`, `sanitizePdfDownloadFileName`.
- sinks: Supabase Storage `upload`/`download`/`remove`/`createSignedUrl`, PostgREST `upsert`/`insert`/`delete`, IndexedDB object stores (`localBucketDb.ts`), `jsPDF` rendering, `URL.createObjectURL`.

### S4 Web UI, Build & Static Entry
- paths: `src/App.tsx`, `src/main.tsx`, `src/components/**`, `src/index.css`, `index.html`, `vite.config.ts`
- reached by: P1, P2
- input: Interactive form inputs (customer info, line items, document numbers, dates, notes), stored `payload` JSONB records loaded for editing, and `localStorage` theme preference.
- invariants:
  - I8 Unauthenticated sessions are gated in the UI to `LoginPage`, `refreshData` returns early when `auth.session` is null, and Vercel serves `Content-Security-Policy` (`script-src 'self'`), `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY`. Enforced: `src/App.tsx` `App`, `refreshData`, `vercel.json`.
- sinks: React DOM rendering, browser file downloads (`triggerBrowserDownload`), clipboard copy in setup modal, external dashboard links.

## Global invariants
- G1 Unauthenticated callers (`anon`) must not read or modify `public.customers`, `public.generated_documents`, or `storage.objects` in bucket `documents`. Enforced: `supabase/schema.sql` RLS policies and `revoke all ... from anon`.
- G2 Secret server credentials (`CRON_SECRET`, Supabase `service_role` key) must not be embedded in client-side `src/**` bundles or public assets. Enforced: `src/lib/supabase.ts` (uses publishable/anon key only).
