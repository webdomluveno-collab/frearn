import { describe, expect, it } from 'vitest';
import { anonymizePayoutExamples } from './payout-showcase';

const row = (n: number, amount: unknown) => ({ user_id: `member-${n}`, amount_cents: amount });

describe('public payout cohort', () => {
  it('publishes nothing with fewer than five distinct members, even with repeated withdrawals', () => {
    expect(anonymizePayoutExamples([row(1, 200), row(2, 100), row(3, 500), row(4, 600), row(1, 902)])).toEqual([]);
  });
  it('returns only numeric amounts, one per member, sorted non-chronologically', () => {
    expect(anonymizePayoutExamples([row(1, 555), row(1, 999), row(2, 100), row(3, 250), row(4, 120), row(5, 400), row(6, -6)])).toEqual([100, 120, 250, 400, 555]);
  });
  it('ignores malformed or invalid amounts and identities; limits public examples', () => {
    expect(anonymizePayoutExamples([row(1, NaN), row(2, 1.1), row(3, '1'), row(4, 0), {user_id: '', amount_cents: 500}, row(6, 2)])).toEqual([]);
    expect(anonymizePayoutExamples(Array.from({ length: 20 }, (_, i) => row(i, i + 1)))).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  });
});
