# FAST POS

Point of sale for small shops. Plain HTML, CSS and JavaScript modules: no build step, no dependencies to install. It does not share code or data with FUN PLACE (the site at the repository root).

- `index.html`: public landing page
- `app/`: the POS
- `app/admin.html`: panel of the owner of FAST POS (shops, subscriptions, prices)
- `api/zatca.mjs`: Vercel function that passes requests to ZATCA, which browsers cannot call
- `db/schema.sql`: the online database
- `tests/`: `node --test fast-pos/tests/*.test.mjs` (the database tests need `@electric-sql/pglite`; without it they are skipped)

Run it: `python3 -m http.server 4173 --directory fast-pos`, then open `http://localhost:4173/`. It needs https or localhost.

Live: https://fast-pos-kohl.vercel.app/ (Vercel project `fast-pos`, root directory `fast-pos`, settings in `vercel.json` here). FUN PLACE is a separate Vercel project.

## Where things are

| File in `app/js` | What it does |
| --- | --- |
| `core.js` | All money arithmetic (VAT, discounts, change, returns, drawer). Integer halalas, no DOM, tested |
| `db.js` | IndexedDB storage; `commit()` writes every change of a sale in one transaction |
| `pos.js`, `register.js`, `receipt.js` | Sale screen, shifts and drawer, receipts |
| `sales.js`, `people.js`, `reports.js`, `settings.js` | Sales and returns, customers and expenses, reports, settings and staff permissions |
| `stock.js`, `lines.js`, `labels.js`, `barcode.js`, `camera.js` | Products with sizes and colours, product search, barcode labels, camera scanning |
| `buying.js`, `count.js`, `offers.js` | Purchases and money owed to suppliers, stock counts and losses, offers and coupons |
| `zatca.js`, `fatoora.js` | ZATCA phase 2: the signed XML (no DOM, tested), then connecting a till and sending |
| `config.js`, `api.js`, `cloud.js`, `merge.js`, `admin.js` | Online account, sync between tills, subscription, admin panel |
| `theme.js` | Screen colours (sand, blue, rose, night), kept per device; the values are in `css/app.css` |
| `i18n.js` | English, Arabic, Bangla. The test fails if a string is not translated |

When you add a file under `app/`, add it to the list in `app/sw.js` so it works offline.

## Going online

The online parts (accounts, several tills, subscription, admin panel) are built but switched off until there is a database:

1. Make a Supabase project used only for FAST POS and run `db/schema.sql` once.
2. In Authentication, set the site URL to the address of `/app/` and add `/app/admin.html` to the redirect URLs. Set up an SMTP sender: the built-in one sends only a few emails an hour.
3. Put the project URL and the publishable key in `app/js/config.js` and deploy. Both are public by design; the database is closed except for the functions in the schema.
4. Sign up in the app with the owner's email, then run the last line of `db/schema.sql` to make that account the admin.

To try all of this without Supabase: `node fast-pos/tests/local-cloud.mjs`.

Each till holds its own key. Changes go to an outbox, are pushed when there is internet, and two changes to the same row are merged (`merge.js`). The server refuses new data three days after a subscription ends; the shop can still see its own data on the device.

## ZATCA phase 2

The private key is made on the till and stays there, and the receipt is signed there, so selling works without internet. Simplified invoices are sent afterwards (allowed within 24 hours). Invoices for customers with a VAT number are cleared before they print as tax invoices. All document types have passed the ZATCA developer sandbox. The simulation and production portals need a real VAT number and a code from the Fatoora portal, so they have not been tried yet: use simulation first.

## Limits

- Until the database is connected, data lives in one browser on one device. Clearing browser data erases the shop unless there is a backup file (Settings, Data).
- Staff PINs and permissions separate roles on screen. They are not protection against someone who controls the computer.
- Card and STC Pay are recorded, not charged: there is no terminal integration.
- Subscriptions are extended by hand in the admin panel: there is no payment gateway.
- Stock is one number for each product: there are no branches or warehouses.

Fonts: Barlow, IBM Plex Sans Arabic, Hind Siliguri (OFL). Icons: Lucide (ISC). QR: qrcode-generator (MIT). Signing: @noble/curves and @noble/hashes (MIT). Barcode reading: zxing-wasm (MIT) with ZXing-C++ (Apache 2.0). Demo product photos are AI-generated.
