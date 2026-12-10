import { createHash, timingSafeEqual } from 'node:crypto';

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a, 'utf8').digest();
  const hashB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Vercel Cron endpoint to keep the Supabase project active and prevent free-tier auto-pausing.
 * Scheduled via `vercel.json` (twice weekly: Mondays and Thursdays at 09:00 UTC).
 */
export async function GET(request: Request): Promise<Response> {
  const cronSecret = (process.env.CRON_SECRET ?? '').trim();
  if (!cronSecret) {
    return Response.json(
      { ok: false, error: 'Server misconfigured: CRON_SECRET is required' },
      { status: 500 },
    );
  }

  const authHeader = request.headers.get('authorization') ?? '';
  if (!constantTimeEquals(authHeader, `Bearer ${cronSecret}`)) {
    return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(
    /\/+$/,
    '',
  );
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  if (!supabaseUrl || !supabaseKey) {
    return Response.json(
      { ok: false, error: 'Server misconfigured: missing Supabase credentials' },
      { status: 500 },
    );
  }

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

    const text = await res.text();
    if (!res.ok) {
      console.error(`[keepalive] Upstream Supabase error (${res.status}): ${text}`);
      return Response.json(
        { ok: false, error: 'Upstream keepalive check failed' },
        { status: 502 },
      );
    }

    let dbTime: unknown = text;
    try {
      dbTime = JSON.parse(text);
    } catch {
      // keep raw text
    }

    return Response.json({
      ok: true,
      dbTime,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error(
      `[keepalive] Request failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    return Response.json(
      {
        ok: false,
        error: 'Internal keepalive error',
      },
      { status: 500 },
    );
  }
}
