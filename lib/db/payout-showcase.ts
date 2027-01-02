import 'server-only';
import { unstable_cache } from 'next/cache';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/auth/server';
import { anonymizePayoutExamples, PAYOUT_EXAMPLE_CACHE_SECONDS, type PayoutExampleRow } from '@/lib/payout-showcase';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Only anonymous USD-cent amounts are ever returned to the page or persisted in the Next cache. */
const readCachedPayoutExamples = unstable_cache(async (): Promise<number[]> => {
  const now = Date.now();
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('withdrawal_requests')
      .select('user_id,amount_cents')
      .eq('status', 'paid')
      // A day of delay and a finite 90-day window avoid a live activity feed.
      .gte('updated_at', new Date(now - 90 * DAY_MS).toISOString())
      .lt('updated_at', new Date(now - DAY_MS).toISOString())
      .order('updated_at', { ascending: false })
      .limit(100)
      .abortSignal(AbortSignal.timeout(2500));
    if (error || !data) return [];
    return anonymizePayoutExamples(data as PayoutExampleRow[]);
  } catch {
    return [];
  }
}, ['public-anonymous-paid-withdrawal-examples-v1'], { revalidate: PAYOUT_EXAMPLE_CACHE_SECONDS });

// Also coalesce reads in a warm server worker, including force-dynamic renders.
let cached: { expiresAt: number; amounts: number[] } | undefined;
let inFlight: Promise<number[]> | undefined;
export async function getPublicPayoutExamples(): Promise<number[]> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  if (cached && Date.now() < cached.expiresAt) return cached.amounts;
  if (inFlight) return inFlight;
  inFlight = readCachedPayoutExamples().catch(() => []).then((amounts) => {
    cached = { expiresAt: Date.now() + PAYOUT_EXAMPLE_CACHE_SECONDS * 1000, amounts };
    return amounts;
  }).finally(() => { inFlight = undefined; });
  return inFlight;
}
