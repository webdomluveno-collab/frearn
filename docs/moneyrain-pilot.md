# MoneyRain: private dry run

- Open `/admin/moneyrain-pilot` on a Freearn Netlify Deploy Preview with an existing
  allowlisted administrator. Normal sites, signed-out users, and non-admins receive 404.
- The report uses fixed, synthetic hourly events. It has no provider requests, webhook,
  database tables, public wall, balance changes, cash movements, or production switch.
- Limits: 3 synthetic users, 2 rewards per user, a maximum 0.001 USDT per reward
  and 0.006 USDT across the run. The report demonstrates global view-ID deduplication
  and detection of a conflicting replay among accepted test events.
- Use integer half-units (1 / 200,000,000 USDT) for exact 50/50 allocation. Keep
  sub-cent carry per user; never use floating point or round each reward to cents.
- In the separate provider QA, a real signed hourly callback for 0.00007 USDT worked.
  That does not make the dry run a live integration.

## Before offering a live, capped pilot

Use a separate pilot placement. Verify the raw-body HMAC and publisher/site/event,
allow only consenting named pilot accounts, enforce a persistent atomic uniqueness
constraint on provider/placement/view ID, and make caps and credited balances
transactional. Treat changed duplicate amounts or users as an exception; handle
reversals or reconcile them manually before any pending credit becomes withdrawable.
Verify the actual payout and reconcile the publisher receipt separately from the
user-facing amount. Obtain separate release approval for the real-user pilot.
