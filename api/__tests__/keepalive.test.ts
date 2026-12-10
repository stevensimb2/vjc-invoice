import { afterEach, describe, expect, it } from 'bun:test';
import { GET } from '../keepalive';

const originalEnv = {
  CRON_SECRET: process.env.CRON_SECRET,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
};
const originalFetch = globalThis.fetch;

afterEach(() => {
  if (originalEnv.CRON_SECRET === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalEnv.CRON_SECRET;

  if (originalEnv.SUPABASE_URL === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalEnv.SUPABASE_URL;

  if (originalEnv.SUPABASE_ANON_KEY === undefined) delete process.env.SUPABASE_ANON_KEY;
  else process.env.SUPABASE_ANON_KEY = originalEnv.SUPABASE_ANON_KEY;

  globalThis.fetch = originalFetch;
});

describe('GET /api/keepalive', () => {
  it('fails closed with 500 when CRON_SECRET is unset', async () => {
    delete process.env.CRON_SECRET;
    const res = await GET(new Request('https://example.com/api/keepalive'));
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
  });

  it('rejects missing or invalid Authorization header with 401', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token-1234567890';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key';

    const noHeader = await GET(new Request('https://example.com/api/keepalive'));
    expect(noHeader.status).toBe(401);

    const wrongHeader = await GET(
      new Request('https://example.com/api/keepalive', {
        headers: { authorization: 'Bearer wrong-secret' },
      }),
    );
    expect(wrongHeader.status).toBe(401);
  });

  it('accepts valid Bearer CRON_SECRET and hides raw upstream error bodies', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token-1234567890';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key';

    globalThis.fetch = (async () =>
      new Response('"2026-12-11T00:00:00Z"', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as unknown as typeof fetch;

    const okRes = await GET(
      new Request('https://example.com/api/keepalive', {
        headers: { authorization: 'Bearer super-secret-cron-token-1234567890' },
      }),
    );
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { ok: boolean; dbTime: string };
    expect(okBody.ok).toBe(true);
    expect(okBody.dbTime).toBe('2026-12-11T00:00:00Z');

    globalThis.fetch = (async () =>
      new Response('internal postgres stack trace detail', { status: 500 })) as unknown as typeof fetch;

    const failRes = await GET(
      new Request('https://example.com/api/keepalive', {
        headers: { authorization: 'Bearer super-secret-cron-token-1234567890' },
      }),
    );
    expect(failRes.status).toBe(502);
    const failBody = (await failRes.json()) as { ok: boolean; error: string };
    expect(failBody.ok).toBe(false);
    expect(failBody.error).not.toContain('postgres stack trace');
  });
});
