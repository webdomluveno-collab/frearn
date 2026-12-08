# Official Telegram community integration — QA

December 8, 2026. `/home/macpro/surveys-prod`, branch `codex/freearn-product-redesign`. Review baseline `bf2a326`.

## Final results

- 57 test files / **665 tests passed**, including official URL/new-tab protections across homepage, shared footer and actual app shell, persisted local dismissal, keyboard focus after dismissal, storage-blocked fallback, and no backend call from dismissal.
- Production build, type-check (`--incremental false`), lint and `git diff --check` passed.
- **31 browser states passed**, with zero page errors, API requests, document overflow or reported Axe A/AA violations. Every rendered Telegram link matched the owner-provided URL and included `_blank`, `noopener` and `noreferrer`.
- Public community section: 1440/768/390/320 px × light/dark; expanded public menus at 768/390/320 in both themes; shared help/legal footer at 320 px.
- Actual production dashboard components, isolated synthetic data: 1440/950/900/390/320 px × both themes; expanded Community menus at 900/390/320 in both themes.
- Source comparison found no changes to protected API/callback, auth, provider, financial, database/schema/migration, middleware, configuration or dependency files. Frontend auth functions, withdrawal form, data queries and provider gates still match the preserved snapshot. These paths also have zero diff against this update's baseline `bf2a326`.

Desktop, tablet, mobile community, public menu and dashboard invitation screenshots were visually inspected. An initial sweep caught a contrast issue on the light-theme dock's new label and wrapping overflow in the shared footer. Both were corrected before the final build and sweep. Historical `pass1/browser-audit.json` records those resolved findings; final results are under `final/`.

## Screenshots

- [Desktop homepage section](final/community-1440-light.png)
- [Mobile homepage section](final/community-390-light.png)
- [Tablet dark](final/community-768-dark.png)
- [320 px public menu](final/public-menu-320-light.png)
- [Desktop dashboard invitation](final/dashboard-1440-dark.png)
- [Mobile dashboard invitation and Community menu](final/dashboard-menu-390-light.png)
- [Final browser audit](final/browser-audit.json)
- [Protected source audit](final/source-boundaries.json)

## Reproduction and limits

Use Node 22+, Python 3, Playwright/Chromium and axe-core. Tooling is outside the production dependency tree. Supply `PLAYWRIGHT_MODULE`, `PLAYWRIGHT_BROWSERS_PATH` and `AXE_CORE_PATH` if needed.

```bash
cd /home/macpro/surveys-prod
FREEARN_QA_DIR=/tmp/freearn-community-fixtures npm test -- --maxWorkers=2
python3 scripts/qa/disconnected-run.py npm run build
python3 scripts/qa/disconnected-run.py npm start -- --hostname 127.0.0.1 --port 3107
# Another terminal:
node scripts/qa/community.cjs
node scripts/qa/boundaries.cjs
```

Preview: http://127.0.0.1:3107/#community . Browser checks block non-loopback requests. Private screenshots use actual rendered components with labeled synthetic fixtures and a local browser response override, not production authentication bypasses. Native menus are exercised in the browser; invitation dismissal/persistence is exercised in React tests. No live membership, account, provider flow or financial operation was exercised. Automated Axe checks are not a full accessibility certification. No deployment, push or merge.

[Design, behavior and official icon provenance](../../docs/COMMUNITY.md).
