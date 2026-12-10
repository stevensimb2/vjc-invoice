-- Vens Jaya Computindo (VJC) Document Generator — Grant Authenticated Table Privileges
-- Project: vjc-invoice (jtylhkljdtdveakpopaa)

-- Sync missing created_by columns on existing tables
alter table public.customers
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

alter table public.generated_documents
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

-- Grant schema & table DML privileges to authenticated and service_role
grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.generated_documents to authenticated;

grant all on table public.customers to service_role;
grant all on table public.generated_documents to service_role;

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
