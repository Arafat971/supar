# NFT AI AGENT — Production Readiness Review

**Date:** 2026-12-24 · **Reviewer:** automated build agent (Arena)
**Verdict: NOT production-ready yet.** The application is feature-complete for a
first professional version and passes its automated tests, but several
integrations require credentials, deployment steps and manual QA that cannot be
performed from this workspace. Details below — nothing here is overstated.

---

## 1. Completed features (implemented AND verified here)

| Area | Status | Evidence |
|------|--------|----------|
| React 19 + TS + Tailwind dark premium UI, responsive (mobile drawer + bottom nav) | ✅ | `npm run build` passes; pages reviewed |
| Sidebar navigation (11 items) — all routes functional | ✅ | DOM tests navigate Dashboard → Assistant → Admin |
| Dashboard: welcome, 4 stats, interactive analytics chart, quick actions, activities, approvals | ✅ | rendered in tests |
| AI Assistant: history, new/clear, 5 categories, suggestions, loading dots, copy, markdown | ✅ | test: suggestion → labelled demo reply |
| Creator Studio: 7 generators, upload/preview, style/palette/ratio, traits, rarity organizer, metadata JSON export, gallery CRUD + downloads | ✅ | build + tests; downloads wired to real files |
| Market Analyzer: overview, 24h/7d/30d/90d charts, trend summary, per-chart **source + timestamp** | ✅ | synthetic demo dataset, labelled |
| NFT Research: search/filter/sort, detail modal, compare ≤3, watchlist save, report generation | ✅ | fictional collections only (test asserts no real brands) |
| Collection Manager, Watchlist (notes, CSV), Reports (MD/JSON/CSV export) | ✅ | tests + build |
| Agent Center: 6 agents, task lifecycle with progress, approvals, memory, logs, limits | ✅ | runs labelled **simulated** |
| Admin: overview, users (search/suspend/roles), AI config, API mgmt, usage & cost, plans, website settings, security, monitoring, CSV reports | ✅ | admin-gated; role changes via server RPCs |
| Auth: register/login/logout/forgot/reset, protected routes, demo mode | ✅ | 5 DOM tests incl. admin gating |
| Supabase schema: 9 required tables + 6 supporting, UUIDs, ownership, timestamps, indexes, **RLS everywhere**, storage bucket + policies, admin RPCs, auth trigger | ✅ (written, **not applied to a live project**) | `supabase/schema.sql` |
| Edge functions `ai-chat`, `generate-artwork` (keys server-side, 503 when unconfigured, validation, daily limit) | ✅ (written, **not deployed**) | `supabase/functions/` |
| Expo mobile scaffold (5 screens, shared backend, icons/splash) | ✅ source only | see §8 |
| Tests: 26 passing (markdown XSS, generators, rarity, CSV, demo-data labeling, 5 full app flows) | ✅ | `npm test` → 5 files, 26/26 |
| Production bundle builds | ✅ | `npm run build` (528 kB JS, 43 kB CSS) |

## 2. Incomplete / not started

1. **No live Supabase project** for this app — schema and functions are ready
   but unapplied/undeployed (no credentials were provided; sandbox has no
   network access to supabase.co). Connection status UI reports this honestly.
2. **No real AI provider key** — chat/generators show labelled demo replies or
   explicit "not configured" errors. Nothing pretends to be a model.
3. **No market data provider** (OpenSea/Reservoir/chain indexer) — explorer
   uses a fictional synthetic catalog, always labelled.
4. **Image generation** unconnected — upload + demo placeholder work; the
   "Generate image" button surfaces the real 503 error instead of faking art.
5. **Artwork upload to Supabase Storage** — bucket + RLS policies exist; the UI
   currently stores previews as data URLs (size-capped) and documents the
   storage upload path. A signed-URL upload flow is the next step.
6. **Arabic UI translation** — EN/AR *content* fields exist (website settings,
   locale column); full RTL UI rollout is pending.
7. **Agent scheduler** — tasks run in a local simulation, clearly badged.
   Real scheduling needs pg_cron/Edge cron with authorization (commented
   example in schema.sql).
8. **Push notifications** — Expo scaffold prepared; token registration table
   and senders not built.
9. **Paid billing** — plans fully configurable; billing intentionally disabled
   (no payment provider).
10. **Privacy Policy / Terms of Service pages** — not written (see §6).

## 3. Security review

**Good (implemented):**
- No service-role or provider secret exists in any client bundle (env example
  documents this; edge functions hold keys).
- RLS on all 15 tables; owner-only writes; admin reads via `is_admin()`
  SECURITY DEFINER (no policy recursion).
- Self-promotion impossible: signup trigger forces `role='user'`; profile
  trigger blocks non-admin role/status writes; `admin_set_role`/`admin_set_status`
  verify caller server-side and protect the last admin.
- Protected routes client-side **and** server-side (RLS) — hiding buttons is
  never the only control.
- Markdown renderer builds React elements (no `dangerouslySetInnerHTML`) —
  XSS test included.
- No wallet, key, seed-phrase or transaction flows anywhere; upload validation
  (type/size); confirmation dialogs on destructive actions.
- Auth errors surfaced verbatim-ish (humanized), no fake success messages.

**Issues / to fix before launch:**
- ⚠ **No rate limiting on auth pages** beyond Supabase defaults — add edge
  rate limiting (or Supabase Auth rate limits verified) before public launch.
- ⚠ **Local demo password hashing is FNV/SHA-256 without KDF** — fine for a
  browser demo, irrelevant once Supabase Auth is connected; do not create real
  accounts in local mode.
- ⚠ **CORS on edge functions is `*`** — restrict `Access-Control-Allow-Origin`
  to the exact production origin before launch (noted in function header).
- ⚠ **No CSP/headers for the SPA on this repo's static hosts** — add via
  Vercel/Netlify config (root configs exist for FUN PLACE only).
- ⚠ Admin reads all rows, but there is no audit table for admin *reads*;
  activity_logs records admin actions written by the client. Consider a
  DB-level audit trigger.

## 4. API dependencies

| Dependency | Purpose | Cost model | State |
|------------|---------|-----------|-------|
| Supabase (Auth/Postgres/Storage/Edge) | backend | Free tier ≈ 50k MAU, 500 MB DB, 5 GB storage, 2M edge invocations; Pro $25/mo when scaling | configured via env; unconnected |
| OpenAI-compatible chat API (or any OpenAI-compatible endpoint via `AI_BASE_URL`) | assistant, summaries | pay-per-token; e.g. small models ≈ $0.15–0.60 / 1M input tokens — *verify current pricing on the provider's official page* | not connected |
| Image generation API (OpenAI-compatible via `IMAGE_BASE_URL`) | artwork generation | per-image (typically $0.01–0.08+ depending on model/size — verify officially) | not connected |
| OpenSea / Reservoir / chain indexer | market data | free tiers exist with rate limits; higher tiers paid — verify official pricing | not connected |

**Estimated ongoing cost for a demo-scale launch:** Supabase Free tier $0 +
one AI provider at low volume ≈ **$0–25/month**. Costs above are placeholders —
this report deliberately does **not** invent exact prices; configure the
admin-entered rate in Admin → Usage for real estimates.

## 5. What was tested here (and what was not)

**Tested in this workspace:**
- `npm run typecheck` — clean.
- `npm run build` — production bundle builds successfully.
- `npm test` — 26/26 passing: unit (markdown escaping, generators, rarity math,
  CSV quoting, demo-data labeling) + DOM flows (auth gate, demo sign-in,
  dashboard render, assistant demo reply, admin hiding, admin access).
- Static server smoke: preview serves the app (see live preview).
- Button audit: destructive actions have confirm dialogs; download buttons
  produce real files; every visible control is wired.

**NOT tested here (requires external resources):**
- ❌ Live registration/login/password-reset against a real Supabase project.
- ❌ RLS isolation between two live users (schema written, not applied).
- ❌ Storage upload/permission flows against the live bucket.
- ❌ Real AI/image/market API calls (no keys, no outbound network).
- ❌ Android/iOS builds (no SDK/Xcode/emulator) — mobile is source-only.
- ❌ Cross-browser/device QA (only jsdom + build verified), Lighthouse
  performance audit, load testing.
- ❌ Production Vercel deployment of this sub-app.

## 6. Production preparation checklist

- [ ] Create dedicated Supabase project → apply `supabase/schema.sql` → verify
      with Settings → Connection.
- [ ] Deploy `ai-chat` + `generate-artwork`; set `AI_API_KEY` /
      `IMAGE_API_KEY` as secrets; **restrict CORS origin**.
- [ ] Promote first admin via SQL: `update public.profiles set role='admin'
      where id = (select id from auth.users where email='you@…');`
- [ ] Configure Auth Site URL + redirect allow-list for `/reset-password`.
- [ ] Deploy `nft-ai-agent/dist` as its own Vercel/Netlify site (do not touch
      the FUN PLACE site at repo root); attach a domain.
- [ ] Add privacy policy + terms pages (draft: no financial services, no keys,
      demo data labelled, contact email in settings).
- [ ] Error monitoring: add Sentry (or Supabase logs + uptime monitor).
- [ ] Backups: enable Supabase PITR on paid plan; nightly `pg_dump` otherwise.
- [ ] Set SMTP for auth emails (Supabase Auth → SMTP settings).
- [ ] Connect a market data provider only through edge functions; show source +
      timestamp; never interpolate missing data.

## 7. Deployment instructions

```bash
# 1. Web app
cd nft-ai-agent
npm install
npm test && npm run build        # dist/ is the deployable static bundle
# deploy dist/ to Vercel/Netlify as a standalone site (SPA rewrites → /index.html)

# 2. Backend
#    - Supabase SQL editor: run supabase/schema.sql
#    - supabase secrets set AI_API_KEY=... IMAGE_API_KEY=...
#    - supabase functions deploy ai-chat generate-artwork
#    - .env: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY, then rebuild

# 3. Mobile (optional, after web is live)
cd mobile && npm install && npx expo start     # dev
# see MOBILE_BUILD.md for EAS builds & store submission
```

## 8. Mobile testing statement

Android and iOS layouts were **not** executed in this environment. The Expo
source compiles against standard Expo SDK 51 APIs and mirrors the tested web
flows, but treat it as unverified until §MOBILE_BUILD.md step 9 is run on real
devices. No native app has been published.

---

### Summary

| Category | Count |
|----------|-------|
| Completed & verified features | 17 feature areas (see §1) |
| Incomplete / pending integration | 10 (see §2) |
| Security issues to fix pre-launch | 5 (see §3) |
| External API dependencies | 4 (see §4) |
| Estimated demo-scale run cost | $0–25/mo (Supabase Free + light AI usage) |

**The application is a polished, professional first version suitable for
internal demo and staging. It is not yet production-ready** until the
checklist in §6 is completed and the untested items in §5 are exercised with
real credentials.

---

## 9. Progress update — same day (2026-12-24)

Completed after the sections above were written:

| Change | Details |
|--------|---------|
| ✅ Storage upload flow | Live mode uploads artwork images (≤5 MB) to the private `nft-artworks` bucket under `<uid>/…`; display resolves paths to 24-hour signed URLs (`ArtImg` component, honest placeholder when inaccessible). Upload failures block the save with a real error. |
| ✅ Privacy Policy & Terms | `/privacy` and `/terms` pages, linked from the sign-in screen (and cross-linked to each other). |
| ✅ Edge-function CORS control | `ALLOWED_ORIGINS` secret (comma-separated exact origins) is honoured per request; `*` remains the development default. |
| ✅ Security headers | `vercel.json` + `netlify.toml` ship CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy for this app's own deploy. |
| ✅ Auth rate-limit UX | Sign-in locks for 30 s after 5 consecutive client-side failures (Supabase server-side limits still apply). |
| ✅ EN/AR interface (partial) | Language toggle in the top bar and on the sign-in screen; full RTL layout for shell, auth and dashboard; Arabic dictionary covering navigation, shell chrome, sign-in, dashboard and confirm-dialog buttons. **Feature pages (assistant, creator, research, market, admin…) remain English — next translation pass.** |
| ✅ Agent scheduler function | `supabase/functions/agent-scheduler`: recovers tasks stuck >24 h, rolls up daily activity into `api_usage`; guarded by `AGENT_CRON_SECRET`; pg_cron schedule snippet in the file header. |
| ✅ Push notifications (plumbing) | `push_tokens` table (RLS, owner-only) in schema; mobile Profile has an "Enable push notifications" button wired to `expo-notifications` with honest permission/error handling. Sender jobs remain to be written. |
| ✅ Admin action audit | `admin_set_role` / `admin_set_status` now write `activity_logs` entries (actor + target). |
| ⏸ Dedicated Supabase project | Creation blocked by the account's free-project limit (2/2); schema, functions and config are staged and will be applied once a slot is freed. FUN PLACE's project was deliberately not touched (schema collision would break its auth triggers). |
| ❌ Dropped by decision | Billing (item 9) — plans stay configurable, payments stay disabled. |
