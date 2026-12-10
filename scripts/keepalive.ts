/**
 * Standalone Supabase keepalive script.
 *
 * Usage:
 *   bun run keepalive                       # Single ping
 *   bun run keepalive:loop                  # Continuous loop every 72 hours (3 days)
 *   bun run keepalive -- --loop --interval-hours=24
 */
import fs from 'fs';
import path from 'path';

function loadLocalEnv(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const file of ['.env.local', '.env']) {
    const full = path.resolve(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in result)) {
        result[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
  return result;
}

const fileEnv = loadLocalEnv();
const supabaseUrl = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  fileEnv.SUPABASE_URL ||
  fileEnv.VITE_SUPABASE_URL ||
  ''
).replace(/\/+$/, '');

const supabaseKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  fileEnv.SUPABASE_ANON_KEY ||
  fileEnv.VITE_SUPABASE_ANON_KEY ||
  '';

if (!supabaseUrl || !supabaseKey) {
  console.error('[keepalive] Missing SUPABASE_URL / VITE_SUPABASE_URL or ANON_KEY');
  process.exit(1);
}

const args = process.argv.slice(2);
const loopMode = args.includes('--loop');
const intervalArg = args.find((a) => a.startsWith('--interval-hours='));
const intervalHours = intervalArg ? Number(intervalArg.split('=')[1]) : 72;

if (!Number.isFinite(intervalHours) || intervalHours <= 0) {
  console.error('[keepalive] Invalid --interval-hours value');
  process.exit(1);
}

async function ping(): Promise<boolean> {
  const startedAt = new Date().toISOString();
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/keepalive`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });

    const body = await res.text();
    if (!res.ok) {
      console.error(`[keepalive] ${startedAt} FAILED (${res.status}): ${body}`);
      return false;
    }

    console.log(`[keepalive] ${startedAt} OK -> dbTime=${body}`);
    return true;
  } catch (err) {
    console.error(
      `[keepalive] ${startedAt} ERROR: ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  }
}

const ok = await ping();
if (!loopMode) {
  process.exit(ok ? 0 : 1);
}

const intervalMs = Math.round(intervalHours * 60 * 60 * 1000);
console.log(`[keepalive] Continuous mode active — next ping in ${intervalHours}h`);
setInterval(() => {
  void ping();
}, intervalMs);
