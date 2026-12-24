# FUN PLACE — application starter and deployable Supabase backend

A responsive English/Arabic customer storefront and admin workbench. The front end is `index.html`; the Supabase Postgres model, RLS policies, seed catalogue and secure transactional RPCs are in `supabase/schema.sql`. Edge Functions are in `supabase/functions/`.

> **Companion app:** the **NFT AI AGENT** platform lives in [`nft-ai-agent/`](./nft-ai-agent/) — a separate React + TypeScript + Tailwind SaaS (dashboard, AI assistant, creator studio, market research, admin, agent automation) with its own Supabase schema, edge functions and Expo mobile scaffold. It does not modify or depend on this FUN PLACE app; see [`nft-ai-agent/README.md`](./nft-ai-agent/README.md).

## Current cloud setup (20 Dec 2026)

- Supabase project `sedokatijghilxbimtyc` is active (eu-west-1). Migration `20261220035908` (`fun_place_core_platform`) is present; read-only checks returned 8 products, 6 menu items, 186 future sessions and 1 active coupon.
- The four Edge Functions (`create-order`, `create-booking`, `party-enquiry`, `verify-booking`) are ACTIVE in Supabase.
- `index.html` is configured with the project's public publishable key. No service-role secret is in the browser.
- Vercel project domain `https://funplaceksa21.vercel.app` is attached and verified, but the project still has no deployment, so the URL does not serve the application yet.
- Supabase Auth Site URL/redirect allow-list and Edge Function `APP_ORIGIN` are now configured for that assigned domain. SMTP is not configured. The requested admin email is in a private, non-client-readable first-admin allow-list; no Auth user exists yet. After deployment, that email must complete signup/verification for the trusted trigger to assign admin.
- Online payments remain disabled; only cash/venue collection is represented.

## Run the preview

Open `index.html`, or run:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

Without a Supabase project configured, the preview stores its catalogue, customizations, cart, bookings, orders and wishlist in this browser's local storage. That is useful for trying the UI, but **is not server persistence, authentication or admin security**.

## Customer workflows included

- Arabic / English switch and RTL / LTR layout.
- Shop product search, category filters, sorting, cart quantities, wishlist, coupon display and order history.
- Cash-on-delivery order placement. When Supabase is connected, order prices and stock are recalculated/locked transactionally on the server; cart data is not trusted. No card payment is faked.
- F&B menu, food ordering, coupon redemption, playground session selection and capacity-checked booking requests.
- Birthday-party enquiry flow; party requests remain unpaid until staff confirms arrangements.
- Customer email/password sign-up/sign-in with Supabase Auth, session refresh, and authenticated order/booking history.
- A one-time QR booking pass is returned for a confirmed session booking; authorized staff can verify its signed random token through the verification function.

## Admin workflows included

- Sales/order/booking summaries, order and booking status controls, customers derived from orders, basic reports and CSV export.
- Product and F&B menu CRUD, coupon creation/deactivation, session scheduling, session capacity/pricing, booking pause control, theme colors/font, homepage section order/visibility, bilingual text settings, and custom pages with draft/publish state.
- When connected, manager changes for theme, homepage, translations, products, menu, coupons, sessions and page publishing are persisted in Supabase. Staff access is role-checked; staff status changes go through narrow RPCs, while manager-only writes use RLS.

## Connect Supabase

1. Create a Supabase project. In **Admin → Settings**, enter the project URL and its **publishable/anon key** (never the service-role key) and choose **Test & load catalogue**. This public key is intended for browser use; security is enforced by RLS. The value is stored locally in this browser.
2. Apply `supabase/schema.sql` once in the Supabase SQL editor. It creates Auth profile handling, catalogue/menu, customers, orders, bookings, party enquiries, sessions, coupons, audit structures, RLS, seed products/menu and a rolling 31-day session schedule.
3. Promote a trusted account to the first `admin` **using the SQL editor or other trusted operator flow** after sign-up. Example, replace the email with yours:

   ```sql
   update public.profiles p set role='admin'
   from auth.users u where u.id=p.id and u.email='owner@example.com';
   ```

   Never expose an admin-role mutation to the public client. Create subsequent staff through an authenticated invitation flow outside this preview.
4. Install/link Supabase CLI and deploy the Edge Functions. From the project directory:

   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set APP_ORIGIN=https://your-real-domain.sa
   supabase functions deploy create-order
   supabase functions deploy create-booking
   supabase functions deploy party-enquiry
   supabase functions deploy verify-booking
   ```

   Add `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY` to the Edge Function secret environment if your project does not provide them automatically. The service-role key is **server-only**. `APP_ORIGIN` must be the exact production origin; do not leave wildcard CORS for a public deployment. The three guest-capable intake functions have `verify_jwt=false` and perform explicit validation; add CAPTCHA/rate limiting at the edge before public launch.
5. The `funplace-media` Storage bucket, public logo reads, and authenticated manager/admin upload policies are included in the applied schema. The Admin website builder supports logo URL or PNG/JPG/WebP upload (2 MB maximum); it falls back to a local data URL only when cloud is not configured.
6. Verify RLS with an anonymous visitor, normal customer, staff, manager and admin test account. Test order stock races, booking capacity races, coupon limits and cancellations in staging. Payment webhook testing is still pending because no payment provider is configured.

### What Supabase currently powers

- Auth, customer role gating, profile-based admin checks.
- Server-loaded catalogue, F&B menu, active coupon list, public website settings and published pages.
- Transactional order submission (trusted product/menu prices, stock decrement, idempotency, coupon validation/use counts), session booking capacity, unpaid birthday requests and remote order/booking history.
- Staff status changes and audit entries.

Admin logo upload is configured. Full media-gallery management, staff invitations/permission editor, newsletter/WhatsApp/SMS/email, and a general block editor for every page are not complete. The customer account form is email/password; phone OTP needs separate Supabase Auth configuration.

## Payment and launch safety

Online Mada, Visa/Mastercard, Apple Pay and STC Pay are **not connected**. Only cash-on-delivery/venue payment is enabled; no successful card payment is simulated. Before accepting online money, integrate a Saudi-approved acquirer using server-created checkout sessions, signed webhooks and provider sandbox credentials, then verify the merchant account/payment-method approvals. Never store card number/CVV. Add refund workflows only through verified provider APIs/webhooks.

Also complete legal/privacy review, delivery/tax rules, signed invoices, monitoring/backups, rate limiting, malware/image validation, production CSP, SEO metadata/domain sitemap, performance testing and a security review before launch. This repository has not been connected to a live Supabase project or payment gateway because those credentials and merchant approvals were not supplied.

## Verification performed here

- JavaScript parsed with Node (`node --check`).
- Smoke-tested page rendering for home, shop, cart, checkout, admin overview, product manager and booking manager using a DOM harness.
- Static HTTP server returns the app successfully.
- Node syntax check passed after the latest frontend edits. Local smoke tests passed for home, shop, cart, checkout, and local-preview admin overview/products/bookings. Cloud migration tables were verified using read-only row counts, and Supabase reports all four Edge Functions ACTIVE. Vercel production deployment and authenticated end-to-end workflows are still pending.
