# FAST POS

Point of sale for one shop counter. Plain HTML, CSS and JavaScript modules: no build step, no dependencies to install. It does not share code or data with FUN PLACE (the site at the repository root).

- `index.html`: public landing page
- `app/`: the POS
- `tests/`: `node --test fast-pos/tests/*.test.mjs`

Run it: `python3 -m http.server 4173 --directory fast-pos`, then open `http://localhost:4173/`. It needs https or localhost.

Live: https://fast-pos-kohl.vercel.app/ (Vercel project `fast-pos`, root directory `fast-pos`, settings in `vercel.json` here). FUN PLACE is a separate Vercel project.

## Where things are

| File in `app/js` | What it does |
| --- | --- |
| `core.js` | All money arithmetic (VAT, discounts, change, returns, drawer). Integer halalas, no DOM, tested |
| `db.js` | IndexedDB storage; `commit()` writes every change of a sale in one transaction |
| `pos.js`, `register.js`, `receipt.js` | Sale screen, cash register, receipts and ZATCA phase 1 QR |
| `sales.js`, `stock.js`, `people.js`, `reports.js`, `settings.js` | Back office |
| `theme.js` | Screen colours (sand, blue, rose, night), kept per device; the values are in `css/app.css` |
| `i18n.js` | English, Arabic, Bangla. The test fails if a string is not translated |

When you add a file under `app/`, add it to the list in `app/sw.js` so it works offline.

## Limits

- Data is stored in one browser on one device. There is no server, so two tills do not share stock, and clearing browser data erases the shop unless there is a backup file (Settings, Data).
- Staff PINs separate roles on screen. They are not protection against someone who controls the computer.
- Card and STC Pay are recorded, not charged: there is no terminal integration.
- ZATCA phase 2 (Fatoora clearance and reporting) is not implemented.

Fonts: Barlow, IBM Plex Sans Arabic, Hind Siliguri (OFL). Icons: Lucide (ISC). QR: qrcode-generator (MIT). Demo product photos are AI-generated.
