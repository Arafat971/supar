# CHAT -Pay — international calling platform UI

A complete, premium, responsive frontend prototype for **CHAT -Pay**, an international calling, messaging and digital wallet platform. The UI reuses the original vector brand assets in `images/chat-pay/` and does not use an existing company's logo or trademark.

> **Prototype boundary:** The default experience is a functional frontend prototype. Calls, messages, wallet top-ups, packages, advertisements and rewards are simulations. Optional `api/` and `chatpay-backend/` files provide a production-oriented Twilio + Stripe integration, but live mode stays disabled until a separate CHAT -Pay Supabase/Vercel project and secure provider configuration are complete. No credentials are stored in browser code.

## Run the prototype

From the repository root:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

Open the running preview on port **4173**. The app is a static ES-module application; there is no build step and no package installation required to run the demo.

For the optional live backend, see [`chatpay-backend/README.md`](chatpay-backend/README.md). It documents the separate Supabase schema, Vercel API routes, Twilio TwiML callback, Stripe Checkout/webhook and secure environment variables. Copy `.env.example` for local backend development; never commit real values.

The previous FUN PLACE site is preserved as `fun-place-legacy.html`, and its original documentation is preserved as `FUN_PLACE_README.md`.

## Pages

Hash routing keeps every page shareable and works on static hosts.

| Route | Page |
|---|---|
| `#/home` | Home / landing page |
| `#/login` | Login |
| `#/register` | Register |
| `#/dashboard` | User dashboard |
| `#/dialer` | International dialer |
| `#/contacts` | Contacts |
| `#/history` | Call history |
| `#/rates` | International call rates |
| `#/wallet` | Wallet balance |
| `#/add-money` | Add money simulation |
| `#/packages` | Packages |
| `#/transactions` | Transactions and CSV export |
| `#/refer` | Refer & Earn |
| `#/daily-bonus` | Daily Bonus |
| `#/earn-ads` | Earn with Ads simulation |
| `#/agent` | Agent Application |
| `#/help` | Help Center |
| `#/profile` | Profile |
| `#/settings` | Settings |

## Dashboard and navigation

The dashboard includes a wallet balance, quick dial and recharge actions, recent calls, popular destinations, call rates, reward points, daily bonus/referral shortcuts and a support shortcut.

The responsive shell includes:

- Desktop sidebar with grouped navigation.
- Sticky top bar with search, language selector, dark-mode toggle, notifications and profile.
- Mobile drawer with every route.
- Mobile bottom navigation with Dashboard, Dialer, Wallet, History and More.
- Light and dark brand themes, persisted in local storage.
- Local global search with page, contact and destination results; `Ctrl/Cmd + K` opens it and modal focus is keyboard-managed.
- Arabic and Urdu RTL layouts, plus English, Bengali, Hindi, French, Spanish and Chinese.

## Project structure

```text
.
├── index.html                     # Application entry point and PWA metadata
├── styles.css                     # Design tokens, shell, dashboard and responsive base
├── styles-pages.css               # Page-specific components and responsive rules
├── chat-pay-manifest.json         # CHAT -Pay PWA manifest using existing icons
├── js/
│   ├── app.js                     # Router, shell, state, events and demo interactions
│   ├── components.js              # Icons, brand, cards, avatars and state components
│   ├── data.js                    # Realistic demo data and route definitions
│   ├── metadata.js                # Route-specific browser titles and descriptions
│   ├── search.js                  # Local page, contact and destination search index
│   ├── i18n.js                    # Expandable eight-language dictionary and RTL helpers
│   ├── pages.js                   # Landing, authentication and dashboard pages
│   ├── pages-extra.js             # Dialer, contacts, calls, rates, wallet and money pages
│   ├── pages-account.js           # Rewards, agent, help, profile and settings pages
│   ├── page-partials.js           # Shared call, destination, rate and transaction rows
│   ├── runtime-config.js          # Public opt-in live configuration (no secret keys)
│   └── live-api.js                # Optional Supabase Auth/wallet and Vercel API adapter
├── api/                           # Vercel Node functions for Twilio and Stripe
├── chatpay-backend/               # Separate CHAT -Pay Supabase schema and setup guide
├── tests/                         # Backend validation and webhook signature tests
├── .env.example                   # Placeholder environment variable names only
├── images/chat-pay/               # Existing original logo, icon and brand assets — unchanged
├── fun-place-legacy.html          # Preserved previous website
└── FUN_PLACE_README.md            # Preserved previous project documentation
```

## Reusable architecture

- **Router and shell:** `js/app.js` owns hash routing, responsive navigation, theme/language preferences, accessible modals, global search, toasts and demo state.
- **Search and metadata:** `js/search.js` keeps search local to the current demo state; query links such as `#/contacts?q=Rafi` initialise the existing page filters. `js/metadata.js` gives each route a specific browser title and description.
- **Components:** `js/components.js` provides the icon set, brand lockups, avatars, cards, badges and loading/empty/error states.
- **Page modules:** Public/dashboard, money/calling and account/reward pages are separated by responsibility.
- **Data adapter:** `js/data.js` is the single place to replace realistic demo records with future API responses.
- **Translations:** Add a key to the English dictionary in `js/i18n.js`, then add translations to other language dictionaries. Missing keys safely fall back to English.
- **Local prototype state:** Preferences and demo changes use the `chatpay-frontend-prototype-v1` local-storage key. Clearing site data resets the prototype.

## Functional prototype behavior

- Login and registration accept valid demo details and open the dashboard without creating an account.
- The dialer validates a demo number and opens a call-preview modal; it never dials.
- Contacts can be searched, added and favorited locally. Empty search results have a dedicated state.
- Call history and transactions have filters, search and empty states. Transactions can be exported as a frontend-generated CSV.
- Rate estimates and top-up summaries update in the browser. Top-ups are simulations and never charge a payment method.
- Daily bonus and simulated ad rewards update local points and transaction records.
- The Settings **Prototype state lab** demonstrates loading, empty and error states, plus recovery and demo-data restoration.
- Profile edits and notification preferences are saved locally.

## Optional live backend integration

`js/live-api.js` is an opt-in adapter. With `window.CHATPAY_CONFIG.live = false` (the default), all existing demo interactions remain unchanged. When live mode is explicitly configured, it uses Supabase Auth, the Vercel API routes and Stripe hosted Checkout.

The server—not the browser—owns destination rates, package prices, wallet authorization, idempotency checks and provider credentials. Stripe card details never pass through CHAT -Pay. See `chatpay-backend/README.md` for the new-project setup and test checklist. The included TwiML response is an outbound test message, not a complete two-way voice/WebRTC calling product.

## Verification

The prototype was checked with JavaScript syntax checks, CSS parsing, DOM rendering of all 19 routes, all eight language/RTL combinations, responsive navigation, form workflows, filters, local wallet/reward updates, and loading/empty/error recovery states.

### Latest Chromium verification (2026-12-27)

- All 19 routes rendered without error panels; all 16 dashboard sidebar links and the public Rates/Login/Register navigation reached their expected routes.
- Login and registration both opened the demo Dashboard. English, Arabic and Bengali switching passed, and all eight language modes were checked; Arabic and Urdu correctly use RTL.
- At a 390 × 844 iPhone viewport, every route had no horizontal overflow. The mobile drawer opened and navigated to Wallet.
- No JavaScript/page errors, console errors or failed requests were recorded. Country flags use ISO country-code badges instead of emoji so they render reliably on devices without flag fonts.
- Mobile Home keeps Language, Login and Create account controls visible; Arabic wallet artwork is mirrored away from the balance.
- `npm test` passes nine backend validation, signature, raw-body and mocked API-flow tests. Mocked browser tests also covered live-config rendering, Supabase auth, real-call confirmation and Stripe Checkout redirect without contacting external providers.

Prototype limitations: the default demo calls, messages, payments and rewards are simulations only. Live activation still requires a new CHAT -Pay Supabase project, schema migration, Vercel environment variables and tested Twilio/Stripe callbacks. Some long-form landing/demo copy still falls back to English in non-English modes, and light-surface wordmark variants use deep-green `CHAT` rather than the original white-`CHAT` brief.
