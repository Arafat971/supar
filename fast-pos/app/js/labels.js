// Price and barcode stickers for a label printer or an A4 sheet.
import { db, shop } from './db.js';
import { fmt, parseNum } from './core.js';
import { html, raw, icon, $, set, actions, forms, inputs, modal, field, check, fail, table } from './ui.js';
import { t } from './i18n.js';
import { need, tax, pname, cur } from './session.js';
import { bars } from './barcode.js';
import { pickField, pickStart } from './lines.js';
import { printBox } from './receipt.js';

const KEY = 'fp-labels';
// Sheet: columns, rows, then label width and height, top and side margin, gap between columns (mm).
const SHEETS = { a24: [3, 8, 63.5, 33.9, 12.9, 7.2, 2.5], a65: [5, 13, 38.1, 21.2, 10.7, 4.7, 2.5] };
const sizes = () => [['50x25', '50 × 25 mm'], ['40x30', '40 × 30 mm'], ['38x25', '38 × 25 mm'], ['60x40', '60 × 40 mm'], ['a24', t('A4 sheet, {n} labels', { n: 24 })], ['a65', t('A4 sheet, {n} labels', { n: 65 })]];
let ls = [];
const saved = () => { try { return { size: '50x25', price: true, shop: true, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { size: '50x25', price: true, shop: true }; } };

export function openLabels(list) {
  need('stock'); const o = saved(); ls = list.map(p => ({ pid: p.id, n: '1' }));
  modal(t('Print barcode labels'), html`<form data-form="labels">${pickField()}<div id="lbl"></div>
    ${field(t('Label size'), 'size', o.size, { options: sizes(), hint: t('Choose the same size in the printer settings, with margins set to none.') })}
    ${check(t('Show the price'), 'price', o.price, tax().on ? t('Always with VAT, as customers pay it.') : '')}${check(t('Show the shop name'), 'shop', o.shop)}
    <div class="acts"><button class="btn go">${icon('print')}${t('Print')}</button></div></form>`);
  pickStart(p => { const l = ls.find(x => x.pid === p.id); if (l) l.n = String((parseNum(l.n) || 0) + 1); else ls.push({ pid: p.id, n: '1' }); draw(); });
  draw();
}
function draw() {
  const some = ls.some(l => db.products.get(l.pid)?.stock > 0);
  set($('#lbl'), html`${table([[t('Product')], [t('Labels')], ['']], ls.map((l, i) => { const p = db.products.get(l.pid); return html`<tr><td><span dir="auto">${pname(p)}</span>${bars(p.sku) ? '' : html`<small class="bad">${t('This barcode has letters that cannot be printed as bars.')}</small>`}</td><td><input class="num short" inputmode="numeric" value="${l.n}" data-input="lbn" data-i="${i}" aria-label="${t('Labels')} ${pname(p)}"></td><td><button type="button" class="ibtn" data-act="lbRm" data-i="${i}" aria-label="${t('Remove')}">${icon('x')}</button></td></tr>`; }), t('Search above to add the products that need a label.'))}
    ${some ? html`<p class="count"><button type="button" class="link" data-act="lbStock">${t('One label for each piece in stock')}</button></p>` : ''}`);
}
inputs.lbn = el => { ls[el.dataset.i].n = el.value; };
actions.lbRm = el => { ls.splice(el.dataset.i, 1); draw(); };
actions.lbStock = () => { ls.forEach(l => { l.n = String(Math.max(0, Math.floor(db.products.get(l.pid).stock))); }); draw(); };
actions.labels = el => openLabels(el.dataset.id ? [db.products.get(el.dataset.id)] : []);

export const barSvg = code => {
  const b = bars(code); if (!b) return '';
  let d = ''; for (const m of b.matchAll(/1+/g)) d += `M${m.index + 10} 0h${m[0].length}v1h-${m[0].length}z`;
  return raw(`<svg viewBox="0 0 ${b.length + 20} 1" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="${d}"/></svg>`);
};
const label = (p, o) => {
  const x = tax(), pr = x.on && !x.inclusive && !p.zero ? Math.round(p.price * (1 + x.rate / 100)) : p.price;
  return html`<div class="label">${o.shop ? html`<small dir="auto">${shop().name}</small>` : ''}<b dir="auto">${p.name}</b>${barSvg(p.sku)}<span class="code">${p.sku}</span>${o.price ? html`<strong dir="ltr">${cur()} ${fmt(pr)}</strong>` : ''}</div>`;
};
forms.labels = v => {
  const out = [], o = { size: v.size, price: !!v.price, shop: !!v.shop };
  ls.forEach(l => { const n = l.n.trim() ? parseNum(l.n) : 0; if (!Number.isInteger(n) || n < 0) fail(t('Enter a valid quantity.')); const p = db.products.get(l.pid); for (let i = 0; i < n; i++) out.push(p); });
  if (!out.length) fail(t('Add at least one product.'));
  if (out.length > 2000) fail(t('Print at most {n} labels at a time.', { n: 2000 }));
  localStorage.setItem(KEY, JSON.stringify(o));
  const sheet = SHEETS[o.size], [w, h] = sheet ? sheet.slice(2, 4) : o.size.split('x').map(Number);
  let page = `size:${w}mm ${h}mm;margin:0`, css = `--lw:${w}mm;--lh:${h}mm`, body = out.map(p => label(p, o));
  if (sheet) {
    const [c, r, , , top, side, gap] = sheet; page = 'size:A4;margin:0'; css += `;--cols:${c};--gap:${gap}mm;padding:${top}mm ${side}mm 0`;
    const per = c * r; body = Array.from({ length: Math.ceil(out.length / per) }, (_, i) => html`<section style="${css}">${body.slice(i * per, i * per + per)}</section>`);
  } else body = html`<section style="${css}">${body}</section>`;
  return printBox(sheet ? 'labels sheet' : 'labels', page, body);
};
