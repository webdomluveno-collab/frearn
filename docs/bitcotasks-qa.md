# BitcoTasks: QA transport, not public

- Create a dedicated test app only after the owner reviews BitcoTasks' publisher terms. Do not turn on categories for real users or publish a live wall as part of this test.
- The [publisher docs](https://bitcotasks.com/documentations) describe form POST, exact IDs, a legacy signature over user ID + transaction ID + reward units, and a literal `ok` acknowledgment. That signature does not establish a trusted publisher USD amount, status, or payout settlement. No balance code uses this test handler.
- Set `BITCOTASKS_QA_ORIGIN` to the exact `deploy-preview-N--freearn.netlify.app` HTTPS origin, `BITCOTASKS_QA_SECRET` to the dedicated app secret in Netlify only, and `BITCOTASKS_QA_SUBID` to a generated `btqa_` plus exactly 32 lowercase hex characters. Scope these to this preview branch. Keep the existing preview protection enabled; if BitcoTasks cannot reach it, use an isolated public test receiver, not a bypass or a less protected Freearn preview.
- Target `/api/providers/bitcotasks/test-postback`. Test with the approved sandbox or the provider's test feature if available, using exactly that pseudonym. Confirm signed test credit and reversal, and a 200 response body exactly `ok`. Live traffic, wrong hosts, invalid signatures and mismatched or ambiguous parameters must not pass. No database or financial mutations.
- Rollback: remove the three preview variables and redeploy that preview, or unconfigure the callback on the test app. Nothing needs reversing in the ledger.

## Live readiness is separate

When Worker Balance is enabled, ordinary completions first accrue on BitcoTasks; a worker withdrawal can emit one postback per offer type, and available balances may be sent automatically after seven days. The provider dashboard reports conversion and credited-to-publisher amounts separately. Neither is confirmation that Freearn has received the monthly publisher payout.

Before a public launch, verify a genuine Worker Balance withdrawal and the supported reconciliation source with BitcoTasks. Validate the entire unmodified sub ID, compare the transaction to authenticated provider records, and keep a unique persistent transaction reference with atomic balance writes. Reconcile held and reversed items and make publisher cash settlement a separate accounting step. Never advise a user to complete a live offer as a substitute for a verified booking path.
