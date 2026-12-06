# Oiii: admin-only Deploy Preview

The preview is disabled by default, is not listed in the public Earn experience,
and never writes to the database or credits/reverses rewards. Do not add a
production placement or complete live offers in this pilot.

1. Open a PR and wait for its dedicated Netlify Deploy Preview. Use the canonical
   URL in the form `https://deploy-preview-N--SITE.netlify.app`. Use a test
   Supabase project and its own admin account in the preview; do not copy
   production credentials or alter production's auth settings.
2. In [Oiii My apps](https://oiii.si/dashboard.php?p=apps), create or select a
   **dedicated test placement** with the preview's exact origin and the
   callback `<preview-origin>/api/providers/oiii/postback`. Ask the provider for
   test inventory if none is available; do not reuse a live placement.
3. In Netlify, set the four Oiii variables for **Deploy Previews only**, with
   Functions scope if available. Set `OIII_PREVIEW_ENABLED=true`,
   `OIII_PREVIEW_ORIGIN` to that exact origin (no trailing slash),
   `OIII_PLACEMENT_KEY` to Oiii's embed key, and
   `OIII_POSTBACK_SECRET` to Oiii's private signing secret. Keep the signing
   secret in Netlify, not GitHub or chat. The embed key is visible by design
   when a tester opens Oiii's wall. No bearer token is needed. Redeploy the
   preview with the updated variables.
4. Sign in as an allowlisted preview admin and open `/admin/oiii-preview`.
   Confirm ordinary users and signed-out sessions cannot open it; preview
   flags and the exact host are checked on both the page and the endpoint.
   Inspect the test wall using the link in the admin page; don't share that
   third-party link.
5. Copy the pseudonymous test user ID shown on the page into the Oiii
   dashboard's **test postback** tool. Send a test credit and a test reversal
   and check that Oiii records HTTP 200 with exactly `ok`; confirm zero
   wallet/ledger changes. Only signed dashboard tests are acknowledged.
   Invalid tests and all live callbacks are rejected. The callback never logs
   or stores the request contents.

Oiii's [integration guide](https://oiii.si/docs.php) documents the MD5 format as
an interoperability check, not an authorization to write funds: fields such as
status, debug and payout are not authenticated by that signature. A production
financial path would need independently verified, stronger event authentication,
reconciliation and separate approval. This change contains no such path.
