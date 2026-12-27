# CHAT -Pay live backend (Twilio + Stripe)

This directory and the `api/` directory are for a **new CHAT -Pay Supabase/Vercel setup**. They do not modify the existing FUN PLACE Supabase project or its schema.

See [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md) for the current readiness checkpoint, missing configuration names and safe sandbox test matrix.

## Architecture

- `api/calls/create.js` verifies a Supabase user, calculates the destination rate on the server, atomically authorizes/debits the wallet, and only then calls Twilio.
- `api/calls/twiml.js` is the public static TwiML endpoint used by Twilio. It returns a test message and hangs up; it is not a two-way voice/WebRTC calling product yet.
- `api/payments/create-checkout.js` creates a server-priced Stripe Checkout Session. Card details never pass through this frontend.
- `api/payments/webhook.js` reads the raw request stream without invoking Vercel's parsed-body getter, then verifies the Stripe signature and timestamp before calling the database settlement RPC.
- `chatpay-backend/schema.sql` creates separate CHAT -Pay wallet, call, payment and ledger tables with RLS and service-role-only settlement functions.
- Demo mode remains the default. Live mode must be explicitly enabled in the browser configuration after the backend is deployed and tested.

## 1. Create and migrate a new Supabase project

1. Create a new Supabase project for CHAT -Pay in the Supabase dashboard. Do not reuse the FUN PLACE project.
2. Open **SQL Editor** and run `chatpay-backend/schema.sql` once. The schema references `auth.users`, so it must run in Supabase.
3. In **Project Settings → API**, copy the project URL and the public `anon` key. Keep the `service_role` key only in server environment variables.
4. Configure Supabase Auth for email sign-in/sign-up and set the deployed site URL/redirect URLs to the exact CHAT -Pay origin.

No database password or secret key needs to be pasted into chat or source control.

## 2. Configure Vercel environment variables

Create/import a separate Vercel project for this repository, then add these variables in **Project Settings → Environment Variables**:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | New CHAT -Pay Supabase project URL |
| `SUPABASE_ANON_KEY` | Public Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret server-only Supabase key |
| `APP_ORIGIN` | Exact HTTPS origin, for example `https://chatpay.example.com` |
| `TWILIO_ACCOUNT_SID` | Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Secret Twilio auth token |
| `TWILIO_FROM_NUMBER` | Verified Twilio caller ID in E.164 format |
| `TWILIO_TWIML_URL` | Public HTTPS URL ending in `/api/calls/twiml` |
| `STRIPE_SECRET_KEY` | Secret Stripe server key |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the Stripe webhook endpoint |

Use test/sandbox credentials first. Never put `SUPABASE_SERVICE_ROLE_KEY`, `TWILIO_AUTH_TOKEN`, or `STRIPE_SECRET_KEY` in browser JavaScript, Git, screenshots, or chat.

## 3. Provider callbacks

- Set Twilio's TwiML URL to `https://<your-origin>/api/calls/twiml`.
- In Stripe Dashboard → Developers → Webhooks, add `https://<your-origin>/api/payments/webhook` and select the checkout session events. Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`.
- `APP_ORIGIN` must match the public HTTPS origin exactly; do not use a localhost URL for a deployed callback.

## 4. Browser configuration

After deployment, set the public browser configuration in `js/runtime-config.js` (or inject an equivalent runtime config):

```js
window.CHATPAY_CONFIG = {
  live: true,
  apiBase: 'https://your-origin',
  supabaseUrl: 'https://your-project.supabase.co',
  supabaseAnonKey: 'your-public-anon-key'
};
```

The anon key is public by design. The service-role key is never included here. Keep `live: false` or leave the config empty to retain the existing demo experience.

## 5. Test before production

1. Run `npm test` and `npm run check`.
2. Use a Supabase test user and a Stripe test card; verify a successful payment, a failed payment, and duplicate webhook delivery.
3. Use a verified Twilio test number and confirm the wallet hold, call record, and explicit-rejection refund.
4. Test duplicate `Idempotency-Key` requests: they must not create duplicate calls or checkout sessions.
5. Only after those tests, move to live provider credentials and a separate production Supabase project.

## Current boundary

The API and schema are implementation scaffolding, not proof that a provider account is connected. Live calls/payments remain disabled until the new project, schema, environment variables, and provider callbacks are configured and tested. Two-way voice calling requires an additional media/WebRTC design; the included TwiML endpoint is only a safe outbound test response.
