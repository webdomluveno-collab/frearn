# Oiii pilot: manual reconciliation only

**Do not enable on the public Earn page.** PR #13 is the synthetic demo; the isolated QA receiver returned `200 ok` for an Oiii test and rejects live traffic. Neither pilot nor QA grants or reverses balance through callbacks.

## Trusted source and gate

- Oiii’s [postback documentation](https://oiii.si/docs.php) signs the user, transaction ID and reward units. Its signature does not cover the publisher USD payout, status or debug fields. Do not book, reverse or auto-credit from the webhook. Do not use the wall reward display as publisher revenue.
- The authenticated [Conversions view](https://oiii.si/dashboard.php?p=conversions) exposes app, transaction ID, user pseudonym, publisher USD payout and status (`credited`, `held`, `reversed`). Dashboard QA tests can also appear in that view; a status alone cannot prove a live conversion. Require a dedicated, non-QA app; never use its dashboard test button. Require a genuine known activity by an opted-in tester and match the transaction to that activity.
- Use only a handful of opted-in testers with study pseudonyms, never real account IDs, emails or IP addresses. Proposed first trial: one known tester, one genuine small offer requiring no payment, no public listing. Do not open enrollment or enable a production ledger before explicit approval. Do not perform the test on somebody's behalf.
- Preview a verified publisher USD amount at 50% Freearn / 50% participant. No float arithmetic and no rounding up per event. Hold participant settlement until Oiii funds are actually received and a booking record exists. Confirm the publisher's first small withdrawal before scaling; this PR does not withdraw funds.

## Dry run

Run `node --test scripts/oiii-manual-pilot/reconcile.test.mjs`, or pipe an approved, synthetic or minimal pseudonymous review batch to `node scripts/oiii-manual-pilot/reconcile.mjs`. No network, database, import into the ledger or outbound payment. A reviewer supplies `liveVerified` **only** after checking the signed-in Oiii dashboard and confirming the known genuine activity. Never populate it from an incoming event. Supply the actual already-booked IDs as `previouslyBooked` when reviewing subsequent batches.

```json
{
  "pilotApp":"Freearn Pilot",
  "testerIds":["fd_01"],
  "dashboardRows":[{"app":"Freearn Pilot","user":"fd_01","transId":"OF-DEMO","payoutUsd":"0.101001","status":"credited","offer":"Example survey","liveVerified":true}],
  "previouslyBooked":[]
}
```

For the fixture, the split is USD 0.0505005 each. A repeated ID in the same report is blocked, an already-booked ID is never recommended again, and a reversal only flags the existing booking for review. A future posting tool must enforce uniqueness and a single booking transaction in the production ledger, not rely on this dry run. The review output is advisory and does not prove that the funds have settled.

## Stop / rollback

Disable the pilot gate, remove tester access, and leave the QA receiver and protected preview unchanged. Nothing from this dry run needs to be reversed. Reconcile held and reversed items against the provider account before approving any participant payment.
