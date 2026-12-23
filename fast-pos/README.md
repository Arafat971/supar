# FAST POS

Point of sale for small shops. Plain HTML, CSS and JavaScript modules: no build step, no dependencies to install. It does not share code or data with FUN PLACE (the site at the repository root).

- `index.html`: public landing page
- `app/`: the POS
- `app/admin.html`: panel of the owner of FAST POS (shops, subscriptions, prices)
- `server/`: the Cloudflare Worker with the online database (`cloud.mjs`: tables and every function, `worker.mjs`: addresses)
- `api/zatca.mjs`: passes requests to ZATCA, which browsers cannot call; used by the Worker and by Vercel
- `tests/`: `node --test fast-pos/tests/*.test.mjs`

Run it: `node fast-pos/tests/local.mjs`, then open `http://localhost:4180/` (Node 22, nothing to install). `npx wrangler dev` in this folder runs the same on Cloudflare's own engine.

The old address https://fast-pos-kohl.vercel.app/ (`vercel.json`) has no database: there the app works on one device and hides the online parts. FUN PLACE is a separate Vercel project.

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

## Putting it online

Cloudflare's free plan is enough to start, needs no card and does not forbid business use.

1. In the Cloudflare dashboard: Workers & Pages, Create application, GitHub, this repository.
2. Project name: the `name` in `wrangler.jsonc` (now `supar`), root directory `fast-pos`, no build command, deploy command `npx wrangler deploy`, and the branch to publish. The database (D1) is made on the first deploy and its tables on the first request.
3. Open `/app/admin.html` at once and make an account: the first one there becomes the admin. Then set the prices and the WhatsApp number.

After that every push to that branch is published. Do not rename the Worker or remove its `DB` binding: that would start with an empty database.

Free limits (December 2026): 100,000 requests and 100,000 written rows a day, 500 MB for the database. When a limit is reached, tills keep selling and send later. A database can be put back to any minute of the last 7 days (Cloudflare calls it Time Travel).

No emails are sent. A shop owner who forgets the password gets a new one from the admin panel. If the admin forgets theirs, run `update users set admin = 0` in the D1 console and make the admin account again.

Each till holds its own key. Changes go to an outbox, are pushed when there is internet, and two changes to the same row are merged (`merge.js`). The server refuses new data three days after a subscription ends; the shop can still see its own data on the device.

## ZATCA phase 2

The private key is made on the till and stays there, and the receipt is signed there, so selling works without internet. Simplified invoices are sent afterwards (allowed within 24 hours). Invoices for customers with a VAT number are cleared before they print as tax invoices. All document types have passed the ZATCA developer sandbox. The simulation and production portals need a real VAT number and a code from the Fatoora portal, so they have not been tried yet: use simulation first.

## Limits

- Without an online account, data lives in one browser on one device. Clearing browser data erases the shop unless there is a backup file (Settings, Data).
- Staff PINs and permissions separate roles on screen. They are not protection against someone who controls the computer.
- Card and STC Pay are recorded, not charged: there is no terminal integration.
- Subscriptions are extended by hand in the admin panel: there is no payment gateway.
- Stock is one number for each product: there are no branches or warehouses.

Fonts: Barlow, IBM Plex Sans Arabic, Hind Siliguri (OFL). Icons: Lucide (ISC). QR: qrcode-generator (MIT). Signing: @noble/curves and @noble/hashes (MIT). Barcode reading: zxing-wasm (MIT) with ZXing-C++ (Apache 2.0). Demo product photos are AI-generated.
