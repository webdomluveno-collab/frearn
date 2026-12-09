# Weekly Rewards implementation map

Baseline: `0bac9c842337f4699eaa6bf41fc607983c52fcae` (`origin/main`), fetched again during implementation and unchanged. Branch: `feat/freearn-weekly-rewards`. No provider branch was merged. The standalone `/home/macpro/Desktop/Freearn` demo was not edited.

## Files and behavior

- `database/migrations/021_weekly_rewards.sql`: private RLS tables, calendar functions, immutable period snapshots, eligibility projection, durable request guard, campaign/funding/enrollment/reconciliation, serialized idempotent assignment, key reporting/replacement, privacy-safe current/historical leaderboard, persistent goals and audit. No ledger DML or financial triggers.
- `lib/rewards/model.ts`: shared typed view model, integer-cent formatting and milestone states.
- `lib/rewards/crypto.ts`: versioned AES-256-GCM key encryption; stable separate-secret HMAC fingerprints.
- `lib/rewards/validation.ts`: restricted user/admin input schemas, import metadata/CDN/region validation, RFC4180-style CSV parsing, key-pattern removal from evidence/report notes.
- `lib/rewards/server.ts`: server-only default-off gate, committed durable pre-operation guard, service RPC facade, allowlisted error messages, uncached funded promotion read.
- `app/api/rewards/route.ts`: verified-session owner operations; same-origin mutations; private no-store responses; decryption only in the owner reveal POST.
- `app/api/admin/rewards/route.ts`: existing administrator allowlist; preview/import/config/funding/release/review operations. Import preview never returns plaintext, ciphertext or fingerprints. Keys pasted into public metadata are rejected.
- `app/dashboard/rewards/page.tsx`, `components/rewards/rewards-view.tsx`: authenticated weekly journey, authoritative-time countdown, automatic period refresh, progress/pending/approval states, server-allocation-before-animation, reduced motion/skip, collection, transient reveal/copy, invalid-key reports, all-week history, optional ranking privacy and independent goals.
- `components/rewards/gift.tsx`: original code-native ribbon/parcel artwork, not downloaded artwork.
- `components/rewards/rewards.module.css`, `navigation.module.css`: isolated responsive light/dark styling and optional six-column gift dock. Existing Settings remains accessible through the mobile menu and account controls.
- `components/rewards/admin-view.tsx`, `app/admin/rewards/page.tsx`: disabled-program setup, audited future rules, CSV import/preview, stock/funding/cost/capacity views, reconciliation, account holds, reversal review and supplier-reviewed replacements.
- `components/rewards/integrations.tsx`: homepage and dashboard integration; no public promotion without enabled, funded, unpaused capacity.
- Existing homepage/dashboard/layout/app-shell/Control Center receive only targeted guarded component/navigation links. Existing business logic is unchanged.
- `.env.example`: three server-only configuration names; default flag false; empty secret placeholders.
- `public/rewards-inventory-template.csv`: header-only import template.
- `database/weekly-rewards.test.ts`, `lib/rewards/rewards.test.ts`, `routes.test.ts`: isolated database, crypto/input and session/API security tests.
- `scripts/qa/rewards/`: disconnected real-component preview and screenshot/accessibility scripts. Not a production route or authentication bypass.

## Visual refinement record

1. Rendered actual components at desktop/mobile in both themes. Identified inherited authenticated heading styles suppressing the intended display typography and seven narrow dock items. Scoped the hero typography to Rewards; moved mobile Settings into the existing menu while retaining its account-menu link.
2. Re-rendered desktop, 390px mobile and 320px dark mobile. Measured each dock target; fixed the inherited flex layout so six columns have at least 44px targets even at 320px. Checked progress, gift journey, collection, historical claims, personal goals, empty/enrollment states, reduced-motion opening dialog and admin mobile. No document-level horizontal overflow or browser JS errors in captured main states. Automated WCAG A/AA checks are supplemental to screenshot inspection, not proof of complete accessibility.

See `OPERATIONS.md` for exact staging/activation, conservative inventory reservations, timezone/timestamp semantics, rollout limitations, initial capacity and non-destructive rollback.
