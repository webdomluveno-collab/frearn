# Freearn Telegram community

Official destination supplied by the owner: https://t.me/freearonline . Every Telegram link uses the single `TELEGRAM_COMMUNITY_URL` constant, opens in a new tab and includes `noopener noreferrer` plus a screen-reader new-tab hint.

## Presentation

- A public homepage section before future concepts and the final registration invitation, with the requested headline and supporting text. Original code-native conversation graphics use Freearn's lilac, mint and warm yellow palette. The primary action uses the official Telegram mark.
- Homepage footer, shared help/legal footer, and authenticated app footer links.
- A compact dashboard invitation below earning discovery, above recent activity. Dismissal is a versioned browser-local preference (`freearn-community-dismissed-v1`), with a storage-blocked fallback. It makes no backend request, affects no account setting and does not change sign-in behavior. Keyboard focus returns to the main content on dismissal.
- Community / Telegram in the authenticated mobile navigation disclosure and desktop sidebar. Existing five app destinations remain available.
- A public mobile navigation disclosure with a Community group, preserving login and registration access. On narrow phones login moves into this menu to retain readable branding and the appearance control.

Hover/press feedback and the existing progressive entry system provide restrained motion; reduced motion removes decorative transitions. There are no Telegram embeds, membership counts, fictional conversations, automated joins, tracking requests or financial promises. The illustrated conversation bubbles contain general community themes, not quotations or member activity.

## Official icon provenance

`public/brand/telegram.svg` is the unmodified `Logo.svg` from the logo archive linked on [Telegram's official logos page](https://telegram.org/tour/screenshots). That page permits use for linking/forward buttons. This identifies the Telegram destination; Freearn does not claim to represent Telegram. No runtime external image request or new dependency is required.

## Verification

See [local QA evidence](../qa/community/README.md). Live Telegram membership and production account sessions were not exercised. This is a presentation-only integration: no authentication, backend, callbacks, provider configuration, ledger, withdrawal rules, migrations or production data were changed. No deployment, merge or push.
