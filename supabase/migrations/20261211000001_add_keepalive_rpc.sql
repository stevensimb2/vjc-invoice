-- Lightweight read-only RPC used by the scheduled keepalive cron/script
-- to keep the Supabase project active without exposing any table data.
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
