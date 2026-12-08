# Freearn V2 — Possibility Playground

December 8, 2026. Production application repository: `/home/macpro/surveys-prod`, `webdomluveno-collab/frearn`. Work continues on `codex/freearn-product-redesign`; nothing was merged, pushed or deployed.

## Recovery and baseline

The rejected V1 is preserved in commit `43c2fa6` and the local tag `codex/freearn-redesign-v1-snapshot`. This includes the complete source and its QA evidence. V2 replaces its presentation on the same dedicated branch. The existing production baseline remains main commit `5879c246d11ec5796b508319f611a140897c621e`; separate provider branches are not merged.

The production worktree was clean at the start of V2. Existing Desktop demo repositories were not modified.

## Three directions considered

1. **Possibility Playground — selected.** Electric blue, tactile illustrated objects, category-specific worlds and bold condensed type. Discovery is expressive; finance has quiet, legible surfaces. Strong recognition across hero, app and mobile without a mascot.
2. **After-hours Arcade.** An immersive navy/neon entertainment catalog. Rejected because it could make ordinary surveys and withdrawals feel speculative or gaming-only.
3. **Side Quest Journal.** A coral collage with editorial stickers and hand lettering. Rejected because maintaining clear financial interfaces and consistent international typography would be harder.

This is a new composition, art system and interaction layer, rather than a palette adjustment to V1. The bank-like F-in-a-box mark becomes an original forward-ribbon F, the **Freearn Flare**. Electric blue, lilac, apricot, mint and warm yellow recur across art and UI. Self-hosted Barlow Condensed provides expressive headlines; DM Sans carries interface text and financial figures. No font service or new runtime dependency was added.

## The homepage story

- **First viewport:** staggered “FREE TIME. GOOD THINGS AHEAD.”, an original 3D world of games/surveys/discovery, meaningful category stickers, registration and exploration actions, and the actual Revolut minimum with a conditions link.
- **Why Freearn:** an asymmetric illustrated choice composition alongside real reward-tracking benefits. On mobile this becomes a wide illustration followed by readable paired benefits.
- **Discovery:** a keyboard-accessible category stage with distinct survey, game, task and ad scenes. Copy names existing providers, explains conditions and preserves guarded deep links. It invents no offers, rewards or availability.
- **Actual product:** an interactive, read-only tour. Its wallet uses the exact production `BalanceOverview` presenter with an explicitly disclosed empty sample account. It has no identity, backend request, provider launch or financial submit action.
- **How it works:** a five-step connected visual rhythm, alternating at desktop and becoming a vertical story on phones. Provider verification and withdrawal conditions remain explicit.
- **Trust:** a warmer, quieter payout section with rule-derived minimums, native network information, Skrill fees, review timing qualifications, support, terms and privacy links.
- **FAQ:** native keyboard-accessible disclosures with progressive height/opacity animation. Planned loyalty interactions remain inside a clearly marked future-concept disclosure.
- **Final invitation:** an independent cobalt statement and warm action, rather than a repeated hero.

## Actual advantages highlighted

| Public benefit | Existing application evidence / limits |
| --- | --- |
| Several ways to earn from one account | Existing CPX, TimeWall, TheoremReach, Offerwall.GG and MoneyRain presentation and integrations. Availability remains controlled by existing server gates. |
| Reward visibility | The real wallet and transaction history distinguish confirmed, pending and reversed rewards. No live activity is fabricated. |
| A low starting withdrawal minimum | `PAYOUT_RULES.revolut.minimumCents` supplies the advertised $0.10. Other method minima, fees, network and review requirements remain visible. |
| Choice and flexibility | Users choose activities and review provider conditions. Device, country and profile eligibility still apply. Some offers can require a purchase or subscription. |
| A way to get help | Existing contact route and configured support email; no invented response-time promise. |
| Convenient access across devices | Responsive local interface and existing mobile-compatible provider flows. No promise that every activity is available on every device. |

There are no claims of higher payouts, exclusive offers, guaranteed income, instant withdrawals, fabricated user counts, payment proofs, ratings or testimonials.

## Authenticated application

- A dark, expressive navigation rail, recognizable mark, existing search/account menu, and safe-area mobile dock retain the same routes and actions.
- The dashboard pairs a composed discovery feature with a separate real balance/withdrawal presenter. Recent activity, weekly totals and provider availability still use existing server data.
- Earn becomes an illustrated provider index. Only the existing gates decide which tabs appear. Mounted iframes, external launches, URL hash selection, roving tab focus and keyboard navigation remain unchanged.
- Wallet and withdrawals are calmer: restrained surfaces, strong figures, readable method/network choices, distinct statuses and full conditions. Existing amount validation, review, idempotency and submission code is preserved.
- Login, registration and recovery share the new art direction while retaining all existing SDK calls and verification handling.
- Profile, settings, activity and admin inherit the coherent type/color system. Existing profile saving remains unavailable and honestly labeled. Admin remains operational rather than promotional.

## Motion system

`components/fx/motion.tsx` provides progressive scroll entry and optional decorative depth, with a single scheduled frame per scroll region. Off-screen content is never left hidden. Depth is skipped on mobile, when paused, and under reduced motion.

- Finite, staggered hero/type/sticker entrances.
- Gentle decorative depth on the hero; no constant motion on every object.
- Animated category changes, illustration hover response, button press feedback and route-content entry.
- Native FAQ expansion animation with ordinary disclosure behavior as fallback.
- Loading skeleton treatment and actual auth/withdrawal success-state feedback.
- `VerifiedAmount` immediately displays the exact server-provided value, with a short opacity/position transition. It never counts, rounds, synthesizes, or interpolates money.
- Homepage pause control, operating-system reduced motion, and simplified mobile effects.

No new reward-event listener, fake completion, artificial urgency, simulated balance credit or gambling-style anticipation was added.

## Visual verification and refinement

Evidence is in `qa/reinvention-v2/`:

1. **Initial implementation / first refinement:** inspected the new desktop/mobile home, auth, dashboard and wallet. Replaced an off-screen opacity-hidden reveal implementation with always-visible progressive animation. Captured both themes and checked component layouts.
2. **Second refinement:** moved the real minimum into the hero, warmed the trust section, recomposed mobile benefits, corrected balance definition-list semantics and increased small financial labels. Reviewed illustrated Earn, dark auth, mobile dashboard and wallet review.
3. **Narrow-screen follow-up:** the 320px hero was too tall and mobile dashboard artwork crowded the reading column. Reduced the narrow headline/action sizing, gave dashboard art its own lower-right zone, and aligned the public header logo. Focused captures record these changes.
4. **Final matrix and production build:** final results, screenshots, limitations and startup instructions are in `qa/reinvention-v2/README.md`.

Automated accessibility checks supplement actual screenshot inspection; they do not prove subjective visual quality or constitute a full accessibility certification.

## Protected boundaries

The final source comparison checks API/callback routes, auth services, ledger/database/provider modules, withdrawal rules, schema/migrations, middleware, configuration and dependency files against V1. It also compares frontend auth functions, the entire withdrawal form and the data/gate statements of dashboard, wallet and provider selection, ignoring whitespace. See `final/source-boundaries.json`.

No provider flag, secret, callback signature, database structure, balance calculation or financial action was changed. No production service was queried or mutated for QA. Browser previews use a child process with service configuration disconnected; environment files are untouched. Account/admin screenshots use isolated synthetic render fixtures, never a production auth bypass.

## Remaining limits

- Live authenticated accounts, provider iframe contents, real completion callbacks and actual settlement were intentionally not exercised. Tests cover existing logic and contracts.
- Separate AdMantum/OfferwallAPI/OIII branches stay separate. This visual reinvention does not complete or enable those integrations.
- Profile persistence, Google login, card payouts and planned loyalty remain unavailable where they were unavailable before. Referral policy and existing credits/reporting are unchanged.
- Existing terms/privacy placeholders and policy text are preserved; the redesign does not claim legal approval.
- Original images, optimization details and the exact built-in image-generation prompt are documented in `REINVENTION_ASSETS.md`.
