# Freearn — The Everyday Edit

Implementation date: December 8, 2026. Target: `/home/macpro/surveys-prod`, remote `https://github.com/webdomluveno-collab/frearn.git`. This is the real application, not the standalone Desktop frontend demonstration.

## Baseline and integration audit

The checkout originally fetched only `main`. All remote branch references were fetched explicitly without changing the fetch configuration. The working tree was clean before switching branches.

- Original local HEAD: `4eb8ca18724466ccee8e8f14edfdeed8b634db38`, branch `codex/freearn-control-center`.
- Fetched main / redesign parent: `5879c246d11ec5796b508319f611a140897c621e`.
- Original local HEAD diverged from main: 2 local commits / 52 remote commits. `git cherry` identified local Control Center commit `c89bd97` as patch-equivalent to upstream. The other local-only commit records Telegram integration status. That branch and its commits were preserved; no cherry-picking or merging was needed.
- Dedicated branch: `codex/freearn-product-redesign`, created directly from fetched `origin/main`.

| Integration | Relationship to fetched main | Redesign handling |
| --- | --- | --- |
| CPX, AdGem, TimeWall, BitLabs callback | Existing code in main | Preserve code, configuration and gates |
| TheoremReach release, Earn UI, pilot and diagnostics branches | Ancestors of main | Preserve existing launch/auth/pilot controls |
| Offerwall.GG preview and financial integration | Feature tips are ancestors of main | Preserve signed wall/callback and financial gates |
| MoneyRain paid ads | Branch diverges: main has 1 unique commit, feature has 2; **file trees are identical** | Use main's reconciled manual-reward implementation; no merge |
| AdMantum `5c062a5` | Separate: 2 main-only / 9 branch-only commits | Do not merge or expose unfinished integration |
| OfferwallAPI `312a416` | Separate: 2 main-only / 4 branch-only commits | Do not merge |
| OIII manual release | Separate: 0 main-only / 1 branch-only commit | Do not merge |
| Other private pilot/QA branches | Not selected as baseline | Leave separate |

Ancestry describes repository content, not whether a provider is enabled in production. No runtime flags or credentials were inspected for their values or changed.

## Visual direction

An original F-and-step monogram, a warm paper canvas, deep pine, a limited persimmon accent, sage, apricot and dusty lilac. Self-hosted DM Sans carries the interface; system Georgia supplies editorial italic accents. No external fonts, generated stock illustrations, gradients, glass effects, fabricated payouts or invented social proof are introduced.

- Public landing: an original vector payout ticket, distinct discovery categories, a numbered process, payout-method index, native FAQ disclosures and a clear closing invitation. Actual payout minima remain sourced from existing withdrawal rules.
- Existing planned loyalty calculator/level explorer remain available inside a clearly marked future-concept disclosure. They do not change balances or reward policy. Existing public section bookmarks remain valid.
- Navigation: unified branding, legible active states, activity search, wallet amount, account menu and mobile bottom navigation. Existing routes, search escaping and sign-out are preserved.
- Dashboard: primary available balance, subordinate pending/lifetime summaries, category illustrations, provider shortcuts, weekly ledger visualization and recent activity. No synthesized financial values.
- Earning marketplace: provider directory and selection, intentional empty/unavailable states, readable instructions and distinct game/survey/task presentation. Existing live/preview eligibility decides which providers appear. Games remain delivered through existing provider catalogs; no fake game inventory.
- Wallet/withdrawals: clear available/pending/lifetime hierarchy, responsive payout-method picker, network requirements, amount validation, review step, error feedback, request status and history. The existing financial submission logic is unchanged.
- Transactions: readable descriptions, dates, status words, signed amounts, filters, CSV export and native detail dialogs remain in place.
- Account: refined profile/settings presentation and display preferences. Existing profile fields had a no-op submit; the UI now honestly labels them as a preview and disables the ineffective save control. No persistence endpoint is invented.
- Authentication: redesigned login, registration and recovery layouts; all existing SDK calls, validation, verification, redirects and recovery handling are retained.
- Admin: matching operations workspace, Control Center, per-user earnings report and MoneyRain review styling. Existing permissions, finance reads and approval/rejection actions are unchanged.
- Appearance: light/dark/system using the already installed `next-themes`, saved only in browser storage. Hydration-safe selector, native controls, focus rings, reduced-motion support and narrow-screen layout rules.

## Source boundaries

No changes to `app/api/`, `app/auth/`, `lib/auth/`, `lib/db/`, `lib/providers/`, `lib/wallet/`, `lib/withdrawals.ts`, `lib/money.ts`, `database/`, `supabase/`, `middleware.ts`, provider/site configuration or environment files. No database or financial transaction was executed. No new runtime dependency was installed in the repository. No deployment, push or merge into main was performed.

## Verification

See `../qa/redesign/README.md` for results, screenshots, audit scope and reproducibility. Account/admin screenshots use production React components with synthetic fixtures, not real user records. Public/auth screenshots use the running Next application with service credentials disabled in its local subprocess. Auth guards were not bypassed.

The local Next 14 package does not bundle `dist/docs`; styling conventions were checked against the [versioned Next 14 CSS documentation](https://nextjs.org/docs/14/app/building-your-application/styling/css-modules). The Supabase skill's current changelog was consulted; no SDK or database implementation was changed.

## Existing limitations retained

- Separate provider branches are not incorporated; AdMantum is absent from the chosen main baseline.
- Profile editing does not yet have persistence. Google login, card payouts and proposed loyalty levels remain unavailable/planned as before.
- No new referral program or policy was added. Existing referral credits and admin reporting are preserved.
- Production authentication, live provider embeds and real withdrawal settlement were not exercised. Tests cover their contracts/gates; manual QA used disconnected components.
- Existing terms/privacy pages identify themselves as placeholders pending legal review; their policy text is preserved.
