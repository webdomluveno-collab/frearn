# Offerwall.GG isolated pilot

**Do not use a payout wallet or the production ledger.** Keep production reward flags off and leave the production placement callback unchanged during QA.

## Already checked

- 60 Cent per USD on the Freearn placement; the recipient share is not applied twice.
- Official dashboard credit and reversal reached the test-only receiver without creating a conversion or ledger movement.
- The callback handler and conversion verification code, using a local fixture for the provider API and an isolated PostgreSQL-compatible ledger, passed the following checks after the role fix:
  - Dashboard test returns success without a credit or a provider API lookup.
  - Disabled or pending real-mode processing does not credit.
  - A $1 conversion at the configured split credits the correct fixture account 60 cents.
  - Repeated GET/POST delivery credits once; reversal nets to zero.
  - A late credit for an already-reversed conversion creates no ledger movement.

These are isolated test results, not proof of an authentic provider conversion being processed.

## Remaining real-provider check

1. Confirm a QA-only database, application URL, and placement. Verify the app cannot connect to the production database, and use only QA-scoped secrets. The app must not admit regular production sign-ins or process real withdrawals.
2. Apply the corrected RPC only in that isolated database. Use one QA account and an approved conversion path. If the provider offers no genuine test conversion, use only a provider-permitted small pilot on a separate placement; do not self-complete, recruit a participant or touch a purchase unless authorized and permitted.
3. Match callback and authenticated conversion to one transaction and confirm the exact matching QA user and 60% reward, recorded once. Check duplicate delivery only via a provider-supported retry.
4. Verify a provider-sanctioned test reversal if available. Do not trigger fraud or cancel a real order to obtain one. Record any untested provider behavior and keep the live wall disabled until rollout is explicitly approved.
