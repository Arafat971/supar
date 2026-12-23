// Products and purchases.
import { db, all, commit, uid, nextNo } from './db.js';
import { fmt, fmtQty, plain, toMinor, parseNum, averageCost, toCsv, parseCsv, dayKey } from './core.js';
import { html, raw, icon, $, set, actions, forms, inputs, modal, field, check, fail, toast, table, saveFile, closeTop, closeAll } from './ui.js';
import { t } from './i18n.js';
import { needAdmin, pname, when, me } from './session.js';
import { amount } from './register.js';

const f = { q: '', cat: '', low: false };
const uniq = k => [...new Set(all('products').map(p => p[k]).filter(Boolean))].sort();
const hit = (p, q) => !q || [p.name, p.nameAr, p.sku, p.brand].some(x => x?.toLowerCase().includes(q));
const isLow = p => p.track && !p.off && p.stock <= p.alert;

export function products(el, arg) {
  if (arg === 'low') f.low = true;
  set(el, html`<div class="page"><div class="head"><h1>${t('Products')}</h1>
      <label class="btn">${icon('upload')}${t('Import')}<input type="file" accept=".csv,text/csv" class="vh" data-change="impCsv"></label>
      <button type="button" class="btn" data-act="prodCsv">${icon('download')}${t('Export')}</button><button type="button" class="btn go" data-act="prod">${icon('plus')}${t('Add product')}</button></div>
    <div class="filters"><input type="search" value="${f.q}" data-input="pf" data-k="q" placeholder="${t('Name, barcode or brand')}" aria-label="${t('Name, barcode or brand')}">
      <select data-change="pf" data-k="cat" aria-label="${t('Category')}"><option value="">${t('All categories')}</option>${uniq('category').map(c => html`<option ${raw(c === f.cat ? 'selected' : '')}>${c}</option>`)}</select>
      <label class="check"><input type="checkbox" ${raw(f.low ? 'checked' : '')} data-change="pf" data-k="low"><span>${t('Low stock only')}</span></label></div><div id="plist"></div></div>`);
  plist();
}
function plist() {
  const q = f.q.trim().toLowerCase(), l = all('products').filter(p => hit(p, q) && (!f.cat || p.category === f.cat) && (!f.low || isLow(p))).sort((a, b) => pname(a).localeCompare(pname(b))), n = 300;
  set($('#plist'), html`${table([[t('Product')], [t('Barcode / SKU'), 'opt'], [t('Category'), 'opt'], [t('Cost'), 'r opt'], [t('Price'), 'r'], [t('Stock'), 'r']], l.slice(0, n).map(p => html`<tr class="tap ${p.off ? 'dim' : ''}" data-act="prod" data-id="${p.id}"><td><span class="pn">${p.img ? html`<img src="${p.img}" alt="">` : html`<i>${icon('box')}</i>`}<button type="button" class="link" dir="auto">${pname(p)}</button>${p.off ? html`<span class="tag">${t('Hidden')}</span>` : ''}</span></td><td class="opt num">${p.sku}</td><td class="opt" dir="auto">${p.category}</td><td class="r num opt">${fmt(p.cost)}</td><td class="r num">${fmt(p.price)}</td><td class="r num ${isLow(p) ? 'bad' : ''}">${p.track ? fmtQty(p.stock) : '—'}</td></tr>`),
    db.products.size ? t('Nothing matches these filters.') : html`${t('No products yet.')} <button type="button" class="link" data-act="prod">${t('Add your first product')}</button>`)}
    ${l.length ? html`<p class="count">${l.length > n ? t('Showing {a} of {b}. Search to find the rest.', { a: n, b: l.length }) : t('{n} in total', { n: l.length })}<span>${t('Stock value at cost')} <b class="num">${fmt(l.reduce((a, p) => a + (p.track ? Math.round(Math.max(0, p.stock) * p.cost) : 0), 0))}</b></span></p>` : ''}`);
}
inputs.pf = el => { f[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; plist(); };

let img;
actions.prod = el => {
  needAdmin();
  const p = db.products.get(el?.dataset.id); img = p?.img || '';
  modal(p ? t('Edit product') : t('Add product'), html`<form data-form="prod"><input type="hidden" name="id" value="${p?.id || ''}">
    <div class="photo"><div id="pimg">${img ? html`<img src="${img}" alt="">` : icon('image')}</div><div><label class="btn sm">${t('Choose photo')}<input type="file" accept="image/*" class="vh" data-change="pimg"></label> <button type="button" class="link" data-act="noimg">${t('Remove')}</button></div></div>
    <div class="two">${field(t('Name'), 'name', p?.name || '', { required: true, max: 90, autofocus: !p })}${field(t('Arabic name'), 'nameAr', p?.nameAr || '', { max: 90, hint: t('Printed on the receipt.'), attrs: 'dir="rtl" lang="ar"' })}</div>
    <div class="two">${field(t('Barcode / SKU'), 'sku', p?.sku || '', { max: 60, hint: t('Click here and scan. Leave empty to create one.') })}${field(t('Category'), 'category', p?.category || '', { max: 40, list: uniq('category') })}</div>
    <div class="two">${field(t('Selling price'), 'price', p ? plain(p.price) : '', { num: true, required: true })}${field(t('Cost'), 'cost', p ? plain(p.cost) : '', { num: true, hint: t('What you pay, without VAT. Used for profit.') })}</div>
    <div class="two">${field(t('Stock'), 'stock', p ? fmtQty(p.stock) : '0', { num: true })}${field(t('Warn when stock reaches'), 'alert', p ? fmtQty(p.alert) : '5', { num: true })}</div>
    ${field(t('Brand'), 'brand', p?.brand || '', { max: 40, list: uniq('brand') })}
    ${check(t('Track stock'), 'track', p ? p.track : true, t('Turn off for services.'))}${check(t('Zero-rated (no VAT)'), 'zero', p?.zero)}${check(t('Hide from POS'), 'off', p?.off)}
    <div class="acts"><button class="btn go">${t('Save product')}</button></div></form>`);
};
inputs.pimg = async el => {
  const file = el.files[0]; if (!file) return;
  try { img = await shrink(file, 320); } catch { fail(t('That file is not a picture we can read.')); }
  set($('#pimg'), html`<img src="${img}" alt="">`);
};
export async function shrink(file, max) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
actions.noimg = () => { img = ''; set($('#pimg'), icon('image')); };
const num = (v, label, d = 0) => { if (!String(v ?? '').trim()) return d; const n = parseNum(v); if (Number.isNaN(n)) fail(t('Enter a valid number: {x}', { x: label })); return Math.round(n * 1000) / 1000; };
/** 13-digit in-store barcode (prefix 20 is reserved for internal use) with an EAN check digit. */
function newSku() {
  const taken = new Set(all('products').map(p => p.sku)); let s;
  do { s = `20${String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(10, '0').slice(-10)}`; s += (10 - [...s].reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10) % 10; } while (taken.has(s));
  return s;
}
forms.prod = async v => {
  needAdmin();
  const old = db.products.get(v.id), sku = v.sku.trim() || newSku();
  if (!v.name.trim()) fail(t('Enter a name.'));
  const clash = all('products').find(p => p.id !== v.id && p.sku.toLowerCase() === sku.toLowerCase());
  if (clash) fail(t('{x} already uses this barcode.', { x: pname(clash) }));
  const id = old?.id || uid();
  await commit({ products: [{ id, name: v.name.trim(), nameAr: v.nameAr.trim(), sku, category: v.category.trim(), brand: v.brand.trim(), price: amount(v.price, t('Selling price')), cost: amount(v.cost, t('Cost'), { empty: 0 }),
    stock: num(v.stock, t('Stock')), alert: num(v.alert, t('Warn when stock reaches')), track: !!v.track, zero: !!v.zero, off: !!v.off, img }] });
  closeTop(); if ($('#plist')) products($('#main')); toast(t('Product saved'));
  if (!old) document.dispatchEvent(new CustomEvent('fp:newProduct', { detail: id }));
};

const COLS = ['name', 'name_ar', 'barcode', 'category', 'brand', 'price', 'cost', 'stock', 'alert', 'track_stock', 'zero_rated'];
actions.prodCsv = () => saveFile(`fast-pos-products-${dayKey(Date.now())}.csv`, toCsv([COLS, ...all('products').map(p => [p.name, p.nameAr, p.sku, p.category, p.brand, plain(p.price), plain(p.cost), p.stock, p.alert, p.track ? 1 : 0, p.zero ? 1 : 0])]));
inputs.impCsv = async el => {
  needAdmin();
  const file = el.files[0]; if (!file) return; el.value = '';
  const [head, ...rows] = parseCsv(await file.text()), ix = Object.fromEntries((head || []).map((h, i) => [h.trim().toLowerCase(), i]));
  if (ix.name === undefined || ix.price === undefined) fail(t('The file needs at least the columns name and price. Use Export to get a sample.'));
  const bySku = new Map(all('products').map(p => [p.sku.toLowerCase(), p])), seen = new Set(), out = [];
  rows.forEach((r, n) => {
    const g = k => (ix[k] === undefined ? undefined : (r[ix[k]] || '').trim()), bad = c => fail(t('Row {n}: check {c}. Nothing was imported.', { n: n + 2, c }));
    if (!g('name')) bad('name');
    const sku = g('barcode') || newSku(), old = bySku.get(sku.toLowerCase());
    if (seen.has(sku.toLowerCase())) bad('barcode'); seen.add(sku.toLowerCase());
    const money = (k, d) => { const s = g(k); if (!s) return d; const m = toMinor(s); if (Number.isNaN(m) || m < 0) bad(k); return m; };
    const qty = (k, d) => { const s = g(k); if (!s) return d; const m = parseNum(s); if (Number.isNaN(m)) bad(k); return m; };
    if (!g('price')) bad('price');
    out.push({ id: old?.id || uid(), img: old?.img || '', off: old?.off || false, name: g('name'), nameAr: g('name_ar') ?? old?.nameAr ?? '', sku, category: g('category') ?? old?.category ?? '', brand: g('brand') ?? old?.brand ?? '',
      price: money('price'), cost: money('cost', old?.cost || 0), stock: qty('stock', old?.stock || 0), alert: qty('alert', old?.alert ?? 5), track: g('track_stock') ? g('track_stock') !== '0' : old?.track ?? true, zero: g('zero_rated') ? g('zero_rated') !== '0' : old?.zero ?? false });
  });
  if (!out.length) fail(t('The file has no products.'));
  await commit({ products: out }); products($('#main')); toast(t('{n} products imported', { n: out.length }));
};

/* ---------- purchases ---------- */
let pl = [];
export function purchases(el) {
  const l = all('purchases').sort((a, b) => b.ts - a.ts);
  set(el, html`<div class="page"><div class="head"><h1>${t('Purchases')}</h1><button type="button" class="btn go" data-act="buy">${icon('plus')}${t('Add purchase')}</button></div>
    ${table([[t('No.')], [t('Date')], [t('Supplier')], [t('Supplier invoice'), 'opt'], [t('Items'), 'r'], [t('Total'), 'r']], l.map(p => html`<tr class="tap" data-act="buyView" data-id="${p.id}"><td><button type="button" class="link">${p.no}</button></td><td>${when(p.ts)}</td><td dir="auto">${p.supplier}</td><td class="opt">${p.ref}</td><td class="r num">${p.lines.length}</td><td class="r num">${fmt(p.total)}</td></tr>`), t('No purchases yet. Add one when goods arrive: stock and cost are updated for you.'))}</div>`);
}
actions.buyView = el => { const p = db.purchases.get(el.dataset.id); modal(p.no, html`<p dir="auto">${p.supplier}${p.ref ? `, ${p.ref}` : ''}<br>${when(p.ts)}, ${p.by}</p>${table([[t('Product')], [t('Quantity'), 'r'], [t('Unit cost'), 'r'], [t('Total'), 'r']], p.lines.map(l => html`<tr><td dir="auto">${l.name}</td><td class="r num">${fmtQty(l.qty)}</td><td class="r num">${fmt(l.cost)}</td><td class="r num">${fmt(Math.round(l.qty * l.cost))}</td></tr>`))}<p class="count"><span>${t('Total')}</span><b class="num">${fmt(p.total)}</b></p>`); };
actions.buy = () => {
  needAdmin(); pl = [];
  if (!db.products.size) fail(t('Add your products first.'));
  modal(t('Add purchase'), html`<form data-form="buy"><div class="two">${field(t('Supplier'), 'supplier', '', { required: true, max: 80, list: [...new Set(all('purchases').map(p => p.supplier))] })}${field(t('Supplier invoice'), 'ref', '', { max: 40 })}</div>
    <div class="field"><label for="buyq">${t('Add product')}</label><input id="buyq" type="search" data-input="buyq" placeholder="${t('Scan a barcode or search products')}" autocomplete="off"></div><div class="pick" id="buyhits"></div><div id="buyl"></div>
    <div class="acts"><button class="btn go">${t('Save and add to stock')}</button></div></form>`);
  $('#buyq').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#buyhits button')?.click(); } });
  drawBuy();
};
inputs.buyq = el => { const q = el.value.trim().toLowerCase(); const l = q ? all('products').filter(p => p.track && hit(p, q)).sort((a, b) => (b.sku.toLowerCase() === q) - (a.sku.toLowerCase() === q)).slice(0, 6) : []; set($('#buyhits'), html`${l.map(p => html`<button type="button" data-act="buyAdd" data-id="${p.id}"><b dir="auto">${pname(p)}</b><span class="num">${p.sku}</span></button>`)}${q && !l.length ? html`<div class="empty">${t('No product matches your search.')}</div>` : ''}`); };
actions.buyAdd = el => { const p = db.products.get(el.dataset.id), l = pl.find(x => x.pid === p.id); if (l) l.qty = String((parseNum(l.qty) || 0) + 1); else pl.push({ pid: p.id, name: p.name, qty: '1', cost: plain(p.cost) }); $('#buyq').value = ''; set($('#buyhits'), ''); drawBuy(); $('#buyq').focus(); };
const buyTotal = () => pl.reduce((a, l) => a + (Math.round(parseNum(l.qty) * toMinor(l.cost)) || 0), 0);
function drawBuy() {
  set($('#buyl'), table([[t('Product')], [t('Quantity')], [t('Unit cost')], ['']], pl.map((l, i) => html`<tr><td dir="auto">${l.name}</td><td><input class="num short" inputmode="decimal" value="${l.qty}" data-input="bl" data-i="${i}" data-k="qty" aria-label="${t('Quantity')}"></td><td><input class="num short" inputmode="decimal" value="${l.cost}" data-input="bl" data-i="${i}" data-k="cost" aria-label="${t('Unit cost')}"></td><td><button type="button" class="ibtn" data-act="buyRm" data-i="${i}" aria-label="${t('Remove')}">${icon('x')}</button></td></tr>`), t('Search above to add the goods that arrived.')));
  $('#buyl').insertAdjacentHTML('beforeend', String(html`<p class="count"><span>${t('Total without VAT')}</span><b class="num" id="buyt">${fmt(buyTotal())}</b></p>`));
}
inputs.bl = el => { pl[el.dataset.i][el.dataset.k] = el.value; $('#buyt').textContent = fmt(buyTotal()); };
actions.buyRm = el => { pl.splice(el.dataset.i, 1); drawBuy(); };
forms.buy = async v => {
  needAdmin(); if (!pl.length) fail(t('Add at least one product.'));
  const lines = pl.map(l => { const qty = Math.round(parseNum(l.qty) * 1000) / 1000; if (!(qty > 0)) fail(t('Check the quantity of {x}.', { x: l.name })); return { pid: l.pid, name: l.name, qty, cost: amount(l.cost, l.name) }; });
  const { no, counters } = nextNo('purchase');
  await commit({ purchases: [{ id: uid(), no, ts: Date.now(), by: me().name, supplier: v.supplier.trim(), ref: v.ref.trim(), lines, total: lines.reduce((a, l) => a + Math.round(l.qty * l.cost), 0) }], meta: [counters],
    products: lines.map(l => { const p = db.products.get(l.pid); return { ...p, cost: averageCost(p.stock, p.cost, l.qty, l.cost), stock: Math.round((p.stock + l.qty) * 1000) / 1000 }; }) });
  closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Purchase saved and stock updated'));
};
