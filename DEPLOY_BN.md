# FUN PLACE — Production deployment status & handoff

## Current verified state

- Vercel project: `fun-place-jeddah` (`prj_sDx25xqp6q6u88lsFUAXzphtsJIQ`). Assigned domain: `https://funplaceksa21.vercel.app`; **no deployment exists yet**, so this URL does not serve the app yet.
- Supabase project `sedokatijghilxbimtyc`: schema migration and the private first-admin allow-list migration are applied. Four Edge Functions are ACTIVE.
- The requested owner email has been placed in a private database allow-list. The Auth user itself does not exist yet. After the site is deployed, the owner must sign up and verify the email; the trusted Auth trigger then grants the admin role.
- Payment gateway credentials and SMTP settings were not supplied. Online card payments remain disabled; do not treat orders as paid.

## What blocks one-click publishing from this workspace

The Vercel connector needs either an authorized Git repository source or the complete file contents in the deployment request. It cannot upload a file just by receiving a workspace path, and there is no authenticated Vercel CLI/token in the workspace. The project source is included in this bundle so it can be pushed to an authorized Git repository and imported to the existing Vercel project.

## Deploy through Git

1. Unzip this bundle and push its contents to an authorized GitHub repository (repository root should contain `index.html` and `vercel.json`).
2. In Vercel, import that repository into the existing `fun-place-jeddah` project and deploy the `main` branch to Production. This is a static site; no build command is required.
3. Record the exact production origin shown by Vercel (for example, `https://<assigned-domain>`). Do not assume the project's alias before Vercel assigns it.
4. In Supabase Auth settings, set Site URL to that origin and add the exact origin plus any required auth callback path to the redirect allow-list.
5. Set Supabase Edge Function secret `APP_ORIGIN` to that exact production origin. Do not set a service-role key in browser code.
6. Visit the deployed site, sign up with the allow-listed owner email, and complete email verification. SMTP is currently unset; if email confirmation does not arrive, configure a trusted SMTP provider before trying again.
7. Sign in and open the gear icon to confirm Admin access. Keep payment providers disabled until merchant credentials, signed webhooks, and sandbox tests are complete.

## Bundle contents

- `index.html` — bilingual customer storefront, shop/checkout, playground/party booking, customer account, and admin workbench.
- `supabase/schema.sql` — database/RLS/RPC schema and baseline seed data.
- `supabase/functions/` — four Edge Function sources.
- `vercel.json` and `netlify.toml` — static hosting settings.
- `README.md` — application and backend notes.
