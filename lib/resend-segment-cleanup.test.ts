// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('./creator-promo', () => ({ promoEligibility: vi.fn(async () => ({ firstPaidOrder: true })) }));
vi.mock('./db', () => ({ dbQuery: vi.fn(), dbExecute: vi.fn() }));
import { reconcileContactSegments, syncSegmentToResend } from './resend-contacts';
import { runSegmentSync } from './segment-sync';
import { dbQuery } from './db';
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
beforeEach(() => { vi.stubEnv('RESEND_API_KEY', 'test'); vi.stubEnv('RESEND_AUDIENCE_ID', 'aud'); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); vi.useRealTimers(); });
it('removes excluded contacts on every page, even with no eligible contacts, without deleting contacts', async () => {
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (init.method === 'DELETE') return response({});
    if (url.includes('after=one')) return response({ data: [{ id: 'two', email: 'optout@example.com' }], has_more: false });
    return response({ data: [{ id: 'one', email: 'test@example.com' }], has_more: true });
  });
  vi.stubGlobal('fetch', fetcher);
  const result = await syncSegmentToResend([], new Map(), new Set(['free']));
  expect(result.removed).toBe(2);
  expect(result.failed).toBe(0);
  expect(fetcher.mock.calls.filter(([, init]) => init.method === 'DELETE').map(([url]) => url)).toEqual([
    'https://api.resend.com/contacts/test%40example.com/segments/free',
    'https://api.resend.com/contacts/optout%40example.com/segments/free',
  ]);
});
it('does not mutate memberships when a later listing page fails', async () => {
  const fetcher = vi.fn(async (url: string) => url.includes('after=one') ? response({}, 500) : response({ data: [{ id: 'one', email: 'test@example.com' }], has_more: true }));
  vi.stubGlobal('fetch', fetcher);
  const result = await syncSegmentToResend([], new Map(), new Set(['free']));
  expect(result.failed).toBeGreaterThan(0);
  expect(fetcher.mock.calls.every((args) => !(args as unknown as [string, RequestInit])[1] || (args as unknown as [string, RequestInit])[1].method === 'GET')).toBe(true);
});
it('fails rather than assuming a failed membership lookup means no memberships', async () => {
  const fetcher = vi.fn(async () => response({}, 403)); vi.stubGlobal('fetch', fetcher);
  await expect(reconcileContactSegments('k', 'a@example.com', new Set(['free']), new Set(['free']))).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('retries rate limiting and completes the removal', async () => {
  vi.useFakeTimers(); let n = 0;
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    if (++n === 1) return new Response(JSON.stringify({ name: 'rate_limit_exceeded' }), { status: 429, headers: { 'retry-after': '1' } });
    return response(init.method === 'GET' ? { data: [{ id: 'one', email: 'test@example.com' }], has_more: false } : {});
  }));
  const pending = syncSegmentToResend([], new Map(), new Set(['free']));
  await vi.runAllTimersAsync();
  expect((await pending).removed).toBe(1);
});
it('runs cleanup when the database now has zero eligible users', async () => {
  vi.mocked(dbQuery).mockResolvedValueOnce([{ id: 's', key: 'free', name: 'Free', rule: { all: [{ field: 'plan', op: 'eq', value: 'free' }] }, resend_segment: 'de3500fe-e459-497a-8a1b-eb6a5efb072d' }]).mockResolvedValue([]);
  const fetcher = vi.fn(async (url: string, init: RequestInit) => response(url.includes('contact-properties') ? { data: ['plan','language','lifecycle_stage','cohort_month','tenure_bucket','promo_eligible'].map(key => ({ key })) } : init.method === 'GET' ? { data: [{ id: 'one', email: 'test@example.com' }], has_more: false } : {}));
  vi.stubGlobal('fetch', fetcher);
  const result = await runSegmentSync();
  expect(result.ok).toBe(true); expect(result.removed).toBe(1);
});

it('preserves desired contacts case-insensitively and only removes managed memberships', async () => {
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (url.includes('/segments/free/contacts')) return response({ data: [{ id: 'one', email: 'A@EXAMPLE.COM' }] });
    if (url.includes('/segments/paid/contacts')) return response({ data: [{ id: 'one', email: 'a@example.com' }] });
    if (init.method === 'GET') return response({ data: [{ id: 'free' }, { id: 'manual' }] });
    return response({});
  });
  vi.stubGlobal('fetch', fetcher);
  const result = await syncSegmentToResend([{ id: 'one', identifier: 'a@example.com', name: null, plan: 'free', language: 'en', requested_plan: null, plan_expires_at: null, created_at: '2026-01-01', activated_at: '2026-01-01' }], new Map([['A@example.com', ['free']]]), new Set(['free', 'paid']));
  expect(result).toMatchObject({ ok: 1, failed: 0, removed: 1 });
  expect(fetcher.mock.calls.filter(([, init]) => init.method === 'DELETE').map(([url]) => url)).toEqual(['https://api.resend.com/contacts/a%40example.com/segments/paid']);
  const payload = JSON.parse(String(fetcher.mock.calls.find(([url, init]) => url.endsWith('/contacts') && init.method === 'POST')?.[1].body));
  expect(payload).not.toHaveProperty('unsubscribed');
});
