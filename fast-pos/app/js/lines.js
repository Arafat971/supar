// The "scan or search, then list" box shared by purchases, stock counts, labels and returns of goods.
import { db, all } from './db.js';
import { html, $, set, actions, inputs, fail, camBtn } from './ui.js';
import { t } from './i18n.js';
import { pname } from './session.js';

let onPick, only;
/** Also finds a product when one of its texts contains the search. */
export const hit = (p, q) => !q || [p.name, p.nameAr, p.sku, p.brand].some(x => x?.toLowerCase().includes(q));
export const pickField = () => html`<div class="field"><label for="pkq">${t('Add product')}</label><div class="combo"><input id="pkq" type="search" data-input="pkq" placeholder="${t('Scan a barcode or search products')}" autocomplete="off">${camBtn()}</div></div><div class="pick" id="pkhits"></div>`;
export function pickStart(cb, filter = () => true) {
  onPick = cb; only = filter;
  $('#pkq').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const b = $('#pkhits button'); if (b) b.click(); });
}
const find = q => all('products').filter(p => only(p) && hit(p, q)).sort((a, b) => (b.sku.toLowerCase() === q) - (a.sku.toLowerCase() === q)).slice(0, 8);
inputs.pkq = el => {
  const q = el.value.trim().toLowerCase(), l = q ? find(q) : [];
  set($('#pkhits'), html`${l.map(p => html`<button type="button" data-act="pk1" data-id="${p.id}"><b dir="auto">${pname(p)}</b><span class="num">${p.sku}</span></button>`)}${q && !l.length ? html`<div class="empty">${t('No product matches your search.')}</div>` : ''}`);
};
const pick = p => { onPick(p); const i = $('#pkq'); if (i) { i.value = ''; set($('#pkhits'), ''); } };
actions.pk1 = el => { pick(db.products.get(el.dataset.id)); $('#pkq')?.focus(); };
/** From the camera: only an exact barcode counts. */
export function pickCode(code) {
  const p = all('products').find(x => only(x) && x.sku.toLowerCase() === code.trim().toLowerCase());
  if (!p) fail(t('No product matches “{x}”', { x: code }));
  pick(p);
}
