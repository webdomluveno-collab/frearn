# MoneyRain: Paid ads and manual review

- Paid ads in Earn lists MoneyRain separately from Surveys. Signed-in users get an
  opaque tracking ID generated on the server; neither email nor Freearn account ID
  are shared with the provider. Pending review amounts are not withdrawable.
- The raw-body provider signature is checked before a pending event is written.
  View IDs are permanently unique. A repeated identical event is acknowledged; a
  conflicting event is rejected. The callback never inserts a balance credit.
- The admin queue is visible only to an existing Freearn admin. Staff must match the view
  and gross amount to provider records, confirm the publisher payout was received,
  and explicitly approve before the user's share can enter their balance. Separate
  normal manual withdrawal controls are not changed. The MoneyRain publisher
  accounting unit uses 1 USDT = 1 USD display parity; release only reconciled amounts.
- A single database transaction serializes approvals per user. Each party gets exactly
  half, using half-units at the provider precision. Only accrued whole cents enter the
  ledger; smaller amounts carry forward. Do not mix this provider with the QA ledger.
- Current provider documentation lists a completion callback, not a financial reversal
  feed. Resolve discrepancies in the review queue before approval; any later provider
  clawback requires reconciliation using the established manual correction process.

## Promotion checklist

1. Apply migration 020 in the separate QA project first. Verify signed acceptance,
   idempotent retry, conflicting event denial, and manual approval with synthetic data.
2. Use a distinct provider placement for production (`freearn-live`), not `freearn-qa`
   or `freearn-stage`. Store the generated secret only as a server environment variable
   on the intended site. Staging requires the dedicated QA DB and the exact preview host.
3. Ship code with all switches off. Make the migration independently after validating
   the target database. Set `MONEYRAIN_REVIEW_QUEUE_ENABLED=true` to surface the
   admin link. Start the production callback only after validating its signature and
   actual network reachability. Activate `MONEYRAIN_WALL_ENABLED` last. Enable
   `MONEYRAIN_MANUAL_RELEASE_ENABLED` only after verifying the separate approval path.
4. To stop traffic, switch the wall off first. Keep the receiver available while the
   provider has in-flight events, and keep approval separate. No migration rollback is
   needed for a pause. Never drop reviewed events or their unique IDs.
