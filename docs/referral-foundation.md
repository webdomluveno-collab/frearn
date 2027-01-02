# Referral foundation — disabled by default (2027-01-02)

This local change adds **attribution** only, with a designed account page and a
hypothetical calculator. There is intentionally no referral financial writer,
balance adjustment, automatic payout, or claim on any provider's earnings.

- Both server configuration `REFERRAL_PROGRAM_ENABLED=true` and the owner-controlled
  singleton database row `public.referral_program_settings.attribution_enabled`
  must be true before inviting / attribution. Keep **both false** until the full
  rollout review. The SQL migration creates the row false. Its owner must apply
  any state change separately; anonymous/authenticated/service-role clients
  cannot change settings. No production migration or flag change is part of this work.
- The server's trusted Supabase session identifies the inviter. The backend
  issues an opaque random code once; no user ID/email in the URL. The signup
  page passes only a validly formatted code when both gates are on. Direct
  Supabase Auth signups are also checked by the database gate and lookup.
  The metadata is an untrusted hint and never grants authorization.
- Only a new `auth.users` insertion can link one inviter; existing-account update,
  repeated signup and metadata edits cannot establish/change a link. Unknown and
  malformed codes are ignored; constraint prevents self-referrals. Deleting
  either account cascades to associated attribution rows. Codes are unique, and
  the attribution PK and FK constraints enforce single-level ownership.
- The service-only page displays a scoped aggregate registration count (includes
  unverified signups), no member identities, profile data, payout data or
  transaction history. A read failure is not displayed as zero. The financial
  function is a mathematical illustration only; never passes ledger amounts.

## Launch blockers / deliberate non-features

No provider has been authorized for this new reward program. CPX remains
excluded unless explicit written clearance is obtained; do not infer approval
from offer-wall availability, credited amounts, ordinary app terms, or a
different publisher affiliate program. TimeWall and Offerwall.GG's provider
documentation confirms ordinary reward flows, not our member referral incentive.

Before money is enabled, implement and approve a separate reviewed, auditable
settlement system mapping **specific eligible supported-provider credit IDs**
to actual publisher settlement receipts and verified offer/category permissions.
Reconcile all linked reversals and exclude pre-attribution earnings, unverified
members, registration bonuses and referral awards. A generic provider balance,
gross publisher revenue, confirmed callback, or user's wallet balance is not
proof of eligible net settlement. Keep provider eligibility empty by default.
Verify identity and duplicate-account checks, including operator-reviewed
withdrawal destinations, without claiming to have solved person-level detection.

The intended rule is one completed milestone per full $10 in an individual
referral's net eligible settled member earnings, $0.50 per milestone, never
combining separate members' progress. Use integer cents or the project's
exact fractional-carry accounting, not floats. The calculator in
`lib/referrals/policy.ts` demonstrates whole-cent milestone math only.

Future credit/reversal design must include immutable audit evidence and
transactional idempotent milestone records (unique inviter, referred account,
and ordinal; unique ledger idempotency key); concurrent approvals and replays
must never credit twice. Prevent payouts above the actual eligible settled net
amount, preserve earned balances and reconcile post-credit reversals with legal
terms. Test all paths on an isolated database, verify migrations/RLS, and
obtain explicit approval for production schema changes and funding. Final
published provider-specific eligibility, retention and terms need qualified
review. No financial endpoint or manual approval shortcut exists in this
foundation.
