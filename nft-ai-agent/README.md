# NFT AI AGENT

A professional, dark-premium **AI-assisted NFT workspace**: dashboard, AI
assistant, creator studio, market research, watchlist, reports, admin control
center and an autonomous agent automation center — built with **React +
TypeScript + Tailwind CSS**, prepared for **Supabase** (auth, Postgres with RLS,
storage, edge functions), with an **Expo React Native** mobile scaffold.

> **Demo-data policy:** every synthetic figure in this app is labelled
> (*Demo data / synthetic*). No real market prices are invented, no financial
> transactions exist, no private keys or seed phrases are ever requested.
> AI replies are labelled by their true source — when no AI provider is
> connected the app says so instead of faking a model response.

## Run

```bash
cd nft-ai-agent
npm install
npm run dev        # http://localhost:5173
```

Other scripts: `npm run build` (typecheck + production bundle),
`npm test` (26 unit/DOM tests), `npm run typecheck`.

**Demo access (no backend configured):** on the sign-in screen use
*Continue as demo user* or *Continue as demo admin* —
`user@nftai.demo` / `admin@nftai.demo`, password `Demo1234!`
(stored in this browser only).

## Features

| Area | Highlights |
|------|------------|
| **Dashboard** | Welcome message, 4 stat cards, interactive analytics chart (7/30/90d), quick actions, recent activities, pending approvals |
| **AI Assistant** | Chat history, new/clear conversation, 5 categories, suggested questions, loading animation, copy button, markdown replies, live-vs-demo labelling |
| **NFT Creator** | Collection name / title / description / art-prompt / character / background / trait generators, artwork upload + preview, style/palette/aspect settings, rarity organizer, JSON metadata export, gallery (search, filter, edit, delete, download) |
| **Market Analyzer** | Overview stats, floor/volume/sales charts with 24h·7d·30d·90d ranges, trend summaries, source + timestamp on every chart, provider integration guide (OpenSea / Reservoir / chain indexers) |
| **NFT Research** | Explorer search/filter/sort, collection detail with AI summary + demo-history chart, compare up to 3, save to watchlist, one-click research reports with sources & limitations |
| **Collection Manager** | Create/edit/delete collections, covers, organize artworks, collection preview, project list |
| **Watchlist** | Add/remove, personal notes, demo sparkline history, CSV export |
| **Reports** | Template & AI-assisted report generation, markdown reader, sources/limitations banners, MD/JSON/CSV export |
| **Agent Center** | 6 specialized agents, task create/run/pause/cancel with progress, human approval center, memory (review/delete), execution logs, cost & limits — runs clearly labelled *simulated* until a server scheduler exists |
| **Admin** | Overview, user management (search/suspend/roles via server RPCs), AI config, API management (status probes, never secrets), usage & cost (estimates only from admin-entered rates), plans (billing disabled), website settings (EN/AR content, nav visibility), security center, monitoring, CSV reports |
| **Auth** | Email register/login/logout, forgot/reset password, sessions, protected routes, admin/user roles (server-verified, self-promotion impossible) |

## Supabase setup

1. Create a Supabase project (dedicated — do not mix with another app's schema).
2. Copy `.env.example` → `.env` and fill `VITE_SUPABASE_URL` +
   `VITE_SUPABASE_ANON_KEY` (publishable key only — never a service-role key).
3. Apply `supabase/schema.sql` in the SQL editor. It creates:
   `profiles, conversations, messages, nft_projects, collections, artworks,
   watchlists, research_reports, activity_logs` **plus** `platform_settings,
   api_usage, agent_tasks, agent_approvals, agent_memories, agent_logs` — all
   with UUID PKs, ownership, timestamps, indexes, **RLS**, admin `SECURITY
   DEFINER` RPCs (`admin_set_role`, `admin_set_status`), the auth→profile
   trigger, and a user-scoped `nft-artworks` storage bucket.
4. Deploy edge functions (server-held keys):

   ```bash
   supabase secrets set AI_API_KEY=...          # optional: AI_MODEL, AI_BASE_URL
   supabase secrets set IMAGE_API_KEY=...       # optional: IMAGE_MODEL
   supabase secrets set AGENT_CRON_SECRET=...   # required for agent-scheduler
   supabase secrets set ALLOWED_ORIGINS=https://your-domain.example   # CORS allow-list (optional; dev default *)
   supabase functions deploy ai-chat
   supabase functions deploy generate-artwork
   supabase functions deploy agent-scheduler --no-verify-jwt
   supabase functions deploy push-notify --no-verify-jwt
   ```

   The interface ships with an **EN/AR language toggle** (top bar and sign-in
   screen) with full RTL layout; privacy policy and terms are at `/privacy`
   and `/terms`.

5. Open **Settings → Connection** in the app and press *Test connection* — it
   performs a real read-only probe and reports the exact result.

**Roles:** `admin` | `user`. New sign-ups are always `user` (DB trigger).
Role/status changes only via admin-only RPCs; the last admin cannot be removed.
RLS scopes every row to its owner; admins read all through `is_admin()`.

## Mobile

See [`MOBILE_BUILD.md`](./MOBILE_BUILD.md) — Expo app in `mobile/` (bottom nav:
Home · AI Chat · Creator · Research · Profile), same backend/accounts, with
full Android/iOS build & publish instructions. **Not yet built or published** —
source scaffold only.

## Production readiness

See [`PRODUCTION_REVIEW.md`](./PRODUCTION_REVIEW.md) for the honest review:
completed vs incomplete features, security notes, API dependencies, estimated
costs, deployment instructions, and what was actually tested here.

## Project layout

```
nft-ai-agent/
├── src/                 # React app (pages, components, lib)
├── supabase/
│   ├── schema.sql       # full database + RLS + storage + RPCs
│   └── functions/       # ai-chat, generate-artwork (server-side keys)
├── mobile/              # Expo React Native app (shared backend)
├── PRODUCTION_REVIEW.md # honest readiness report
├── MOBILE_BUILD.md      # Android/iOS build & publish guide
└── README.md            # this file
```

The FUN PLACE storefront at the repository root is **untouched** and continues
to work independently.
