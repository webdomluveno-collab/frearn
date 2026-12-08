# Local redesign QA

December 8, 2026. All evidence is from the production repository's components. **No production data, live account, real provider completion or financial transaction was used.**

## Results

- Vitest: **55 test files, 660 tests passed**. Includes ledger/reservation arithmetic, withdrawal/idempotency APIs, provider signatures/callbacks, fractional-cent accounting and in-memory PGlite migration tests. PGlite tests do not apply migrations to a real database.
- TypeScript: `npm run typecheck -- --incremental false` passed.
- ESLint: `npm run lint` passed, no warnings/errors.
- Production build: passed on Node 24.22.3; all 41 pages generated. Final log is in `build.txt`.
- Production-server smoke test: landing/login in both themes, no page errors, Axe violations or overflow (`production-smoke.json`).
- Axe WCAG A/AA checks (`wcag2a`, `wcag2aa`, `wcag21aa`): **96 combinations, zero reported violations** at 1440px and 390px, light and dark. Additionally, both themes of the expanded planned-loyalty disclosure pass.
- Extra responsive sweep: **36 combinations** at 320px, 768px and 1024px; no horizontal document overflow. No overflow at the main 390px/1440px matrix either. Wide admin tables intentionally scroll inside their own container.
- Theme selection persists after reload; planned-share slider responds to keyboard arrows (70 → 71).
- Signed-out `/dashboard`, `/dashboard/earn`, `/dashboard/wallet` redirect to `/login`; `/admin` returns 404. No auth bypass was added for QA.
- Public browser pass: no page errors. Non-loopback network requests were blocked by the QA browser. The Next process ran with service configuration cleared only in its child environment, preserving all environment files.

Axe is a useful automated check, not a complete accessibility certification. Visual inspection included desktop landing, mobile auth, dashboard, mobile Earn, wallet review and admin reporting. Existing component tests exercise provider tab keyboard navigation, auth, wallet validation/review and request feedback.

## Screenshot index

52 matrix screenshots cover both themes and desktop/mobile sizes; an additional production-build hero capture is in `production-home-desktop.png`. Filename suffixes are `1440-light`, `1440-dark`, `390-light`, `390-dark`.

| Screen | Example |
| --- | --- |
| Public landing | [Desktop light](home-1440-light.png), [Mobile dark](home-390-dark.png) |
| Login | [Desktop light](login-1440-light.png), [Mobile dark](login-390-dark.png) |
| Registration | [Mobile light](register-390-light.png) |
| Recovery | [Mobile dark](forgot-password-390-dark.png) |
| Dashboard | [Desktop light](dashboard-funded-1440-light.png), [Mobile dark](dashboard-funded-390-dark.png) |
| Earning marketplace | [Desktop light](earn-1440-light.png), [Mobile dark](earn-390-dark.png) |
| Transactions | [Desktop light](activity-funded-1440-light.png), [Mobile dark](activity-funded-390-dark.png) |
| Withdrawal form | [Desktop light](wallet-form-1440-light.png), [Mobile dark](wallet-form-390-dark.png) |
| Withdrawal review | [Mobile light](wallet-review-390-light.png) |
| Settings | [Desktop light](settings-1440-light.png) |
| Profile preview | [Mobile light](profile-390-light.png) |
| Admin Control Center | [Desktop dark](admin-control-center-1440-dark.png) |
| Admin users report | [Mobile dark](admin-users-390-dark.png) |

**Account/admin captures are synthetic static render fixtures, with a visible local-QA label.** They include empty/funded/pending/error/loading and long-description/destination layouts. They are never exposed by production app routes. Admin fixtures intentionally show unavailable data rather than fabricated financial reports. Browser event handling for protected screens is covered by component tests, not by these static screenshots. Provider iframes were not loaded in this disconnected environment.

## Reproduction

Use Node 22+ (Node 24.22.3 used for these checks), Python 3 and a separately available Playwright/Chromium plus `axe-core`. These QA tools are not new production dependencies. If they are installed outside the project, set `PLAYWRIGHT_MODULE` to the Playwright module directory, `AXE_CORE_PATH` to `axe-core/axe.min.js`, and `PLAYWRIGHT_BROWSERS_PATH` to the browser installation.

From the repository root:

```bash
# Run one Next process at a time: do not build into .next while dev is running.
python3 scripts/qa/disconnected-run.py npm run dev -- --hostname 127.0.0.1 --port 3107
```

In another terminal:

```bash
FREEARN_QA_DIR=/tmp/freearn-redesign-qa/fixtures npm test -- lib/integration/render.test.tsx lib/integration/redesign.test.tsx --maxWorkers=1
python3 scripts/qa/fixture-server.py
```

Then, in another terminal:

```bash
node scripts/qa/public.cjs
node scripts/qa/components.cjs
node scripts/qa/responsive.cjs
```

The fixture server binds only to `127.0.0.1:3108`. It reads the dev server's compiled root CSS and directly loads account/module styles. Consequently screenshots exercise actual presentation sources, with static component markup in place of live sessions. The browser scripts save JSON audits and screenshots here. Intermediate runtime files stay in `/tmp`.

Stop the local dev server before checking the production build:

```bash
python3 scripts/qa/disconnected-run.py npm run build
```

No instruction here calls a live mutation, launches a provider, migrates a remote database or deploys anything.
