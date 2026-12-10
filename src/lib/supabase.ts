import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL = 'https://jtylhkljdtdveakpopaa.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_GVWHrKDh9NYhjyzpIq7DHQ_tcjEWr7_';
export const SUPABASE_PROJECT_REF = 'jtylhkljdtdveakpopaa';
export const SUPABASE_SQL_EDITOR_URL = `https://supabase.com/dashboard/project/${SUPABASE_PROJECT_REF}/sql/new`;

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim() || DEFAULT_SUPABASE_URL;
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

export const SUPABASE_BUCKET = (import.meta.env.VITE_SUPABASE_BUCKET ?? '').trim() || 'documents';
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/** Detects missing table, schema cache miss, or missing storage bucket errors from Supabase. */
export function isMissingSchemaError(
  error: { code?: string; message?: string; statusCode?: string | number } | null | undefined,
): boolean {
  if (!error) return false;
  const code = String(error.code ?? '');
  const msg = String(error.message ?? '').toLowerCase();

  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('bucket not found') ||
    msg.includes('relation') && msg.includes('not exist')
  );
}
