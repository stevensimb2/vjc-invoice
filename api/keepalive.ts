/**
 * Vercel Cron endpoint to keep the Supabase project active and prevent free-tier auto-pausing.
 * Scheduled via `vercel.json` (twice weekly: Mondays and Thursdays at 09:00 UTC).
 */
export async function GET(request: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(
    /\/+$/,
    '',
  );
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  if (!supabaseUrl || !supabaseKey) {
    return Response.json(
      { ok: false, error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' },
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
      return Response.json(
        { ok: false, status: res.status, error: text },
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
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
