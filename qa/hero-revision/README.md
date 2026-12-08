# Owner-requested hero revision

December 8, 2026. Production application repository, existing redesign branch.

- Replaced only the public hero illustration with original questionnaires, mint banknotes and golden coins; optimized WebP, 1100 × 1100, 75,182 bytes.
- Replaced the supporting copy with: “Give your budget a boost. Earn extra alongside work, between classes, or whenever you have time—with paid surveys and more.”
- Changed the game sticker to “Your time, extra income”; kept the survey sticker, withdrawal conditions and no-guaranteed-earnings note.
- Dashboard/auth artwork and all financial/auth/provider code remain unchanged.

Production build (including type validation) and lint passed. Protected-source comparison passed. Six built-page states at 1440/390/320 px in light/dark passed image loading, copy presence, document overflow and Axe A/AA checks; no page errors. Desktop and mobile screenshots were visually inspected. This small content/asset update did not require a repeat of the full 662-test suite; its previous results remain in the V2 report.

The disconnected preview remains at http://127.0.0.1:3107/ . No production service calls, deployments or transactions. Next reports its existing optional sharp optimization recommendation; the image loads successfully with the existing optimizer. Generation tool, source path and exact prompt: [asset provenance](../../docs/REINVENTION_ASSETS.md#hero-revision--money-and-questionnaires).

[Desktop](hero-1440-light.png) · [Mobile](hero-390-light.png) · [Narrow dark](hero-320-dark.png) · [Audit](browser-audit.json)
