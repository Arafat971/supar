# CHAT -Pay deployment checklist

This checklist contains configuration names only. Never paste provider secrets, service-role keys, access tokens or test card details into this file, chat, source control or browser configuration.

## Verified checkpoint — 2026-12-27

- Dedicated CHAT -Pay Supabase project is `ACTIVE_HEALTHY` for Auth, database and REST.
- Migration `20261227014700` (`chatpay_live_schema`) is applied.
- Supabase Auth email signup is enabled, email confirmation is required, and phone auth is disabled.
- CHAT -Pay Auth site URL is `https://chat-pay-zeta.vercel.app`.
- CHAT -Pay Auth redirect allow list contains the CHAT -Pay site and localhost only; the legacy FUN PLACE origin was removed from this CHAT -Pay project.
- Vercel has `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_ORIGIN` and `TWILIO_TWIML_URL` configured.
- Browser runtime configuration remains `live:false`; no live flow has been enabled.

## Required before live mode

Add or verify these values in the CHAT -Pay Vercel project using the provider dashboards. Do not create placeholder values merely to make health checks pass.

| Variable | Required for |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase RPC and wallet operations |
| `TWILIO_ACCOUNT_SID` | Twilio call creation |
| `TWILIO_AUTH_TOKEN` | Twilio authentication |
| `TWILIO_FROM_NUMBER` | Verified E.164 caller ID |
| `STRIPE_SECRET_KEY` | Stripe test/live Checkout sessions |
| `STRIPE_WEBHOOK_SECRET` | Signed Stripe webhook verification |

Also verify:

- `APP_ORIGIN` exactly matches the public HTTPS origin used for Checkout return URLs.
- `TWILIO_TWIML_URL` is the public HTTPS `/api/calls/twiml` URL.
- The Stripe webhook endpoint is `https://<origin>/api/payments/webhook` and uses the checkout session events required by the integration.
- The Supabase Auth allow list includes every intended CHAT -Pay preview origin and no other product's origin.
- Supabase Auth CAPTCHA, SMS and session-limit settings are reviewed in the dashboard after the connector update; the connector does not expose safe controls for every unrelated Auth setting.

## Safe automated verification

```bash
npm test
npm run check
git diff --check
```

The test suite uses mocked provider responses. It does not create users, place calls, create charges or deliver real webhooks.

## Manual sandbox test matrix

Use provider test/sandbox credentials and a dedicated test user. Record only non-sensitive outcomes in the project tracker.

1. Email sign-up, confirmation and sign-in; verify the session and redirect origin.
2. Create a call with a valid test number; verify wallet hold, call record and TwiML response.
3. Reject a provider call; verify the wallet hold is refunded exactly once.
4. Repeat the same `Idempotency-Key`; verify no duplicate call or charge is created.
5. Create a Stripe test Checkout session; verify the server-calculated amount and return URL.
6. Deliver success, failure and duplicate signed webhook events; verify settlement is idempotent.
7. Verify RLS prevents users from reading or changing another user's wallet, calls, payments or ledger rows.
8. Only then enable `live:true` with the public Supabase URL and public anon key in browser configuration. Never add a service-role key there.

## Deployment verification

- Deploy the current branch as a preview; do not promote production until the sandbox matrix passes and the user approves promotion.
- Check `/`, `/api/health`, `/api/health.js`, `/api/calls/twiml` and `/js/runtime-config.js`.
- Expected demo health remains `mode:"demo"` until the required server configuration is complete.
- Expected browser runtime configuration remains `live:false` in this checkpoint.
- Keep FUN PLACE projects, domains, schemas and deployments untouched.
