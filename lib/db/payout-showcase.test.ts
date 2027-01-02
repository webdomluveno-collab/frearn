import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), gte: vi.fn(), lt: vi.fn(), order: vi.fn(), limit: vi.fn(), abortSignal: vi.fn(), configured: vi.fn(),
}));
vi.mock('next/cache', () => ({ unstable_cache: (callback: unknown) => callback }));
vi.mock('@/lib/auth/server', () => ({
  getSupabaseAdmin: () => ({ from: mocks.from }), isSupabaseConfigured: mocks.configured,
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'synthetic-only');
  mocks.configured.mockReturnValue(true);
  mocks.from.mockReturnValue({ select: mocks.select });
  mocks.select.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ gte: mocks.gte });
  mocks.gte.mockReturnValue({ lt: mocks.lt });
  mocks.lt.mockReturnValue({ order: mocks.order });
  mocks.order.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockReturnValue({ abortSignal: mocks.abortSignal });
});

describe('public payout read (synthetic only)', () => {
  it('only reads paid requests and the minimal projection from the delayed finite period, then caches anonymous values', async () => {
    mocks.abortSignal.mockResolvedValue({ data: Array.from({ length: 5 }, (_, i) => ({ user_id: `member-${i}`, amount_cents: 500 - i * 10 })), error: null });
    const { getPublicPayoutExamples } = await import('./payout-showcase');
    expect(await Promise.all([getPublicPayoutExamples(), getPublicPayoutExamples()])).toEqual([[460, 470, 480, 490, 500], [460, 470, 480, 490, 500]]);
    expect(await getPublicPayoutExamples()).toEqual([460, 470, 480, 490, 500]);
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith('withdrawal_requests');
    expect(mocks.select).toHaveBeenCalledWith('user_id,amount_cents');
    expect(mocks.eq).toHaveBeenCalledWith('status', 'paid');
    expect(mocks.gte).toHaveBeenCalledWith('updated_at', expect.any(String));
    expect(mocks.lt).toHaveBeenCalledWith('updated_at', expect.any(String));
    expect(mocks.order).toHaveBeenCalledWith('updated_at', { ascending: false });
    expect(mocks.limit).toHaveBeenCalledWith(100);
  });
  it('fails closed on database error', async () => {
    mocks.abortSignal.mockResolvedValue({ data: null, error: { message: 'synthetic error' } });
    const { getPublicPayoutExamples } = await import('./payout-showcase');
    expect(await getPublicPayoutExamples()).toEqual([]);
  });
  it('does not contact the database without configured credentials', async () => {
    mocks.configured.mockReturnValue(false);
    const { getPublicPayoutExamples } = await import('./payout-showcase');
    expect(await getPublicPayoutExamples()).toEqual([]);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
