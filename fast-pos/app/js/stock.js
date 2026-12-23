// Products, their sizes and colours, and the product file import.
import { db, all, commit, uid } from './db.js';
import { fmt, fmtQty, plain, toMinor, parseNum, toCsv, parseCsv, dayKey } from './core.js';
import { html, raw, icon, $, set, actions, forms, inputs, modal, field, check, fail, toast, table, saveFile, closeTop } from './ui.js';
import { t } from './i18n.js';
import { need, pname, grouped, vlabel } from './session.js';
import { amount } from './register.js';
import { hit } from './lines.js';
import { eanCheck } from './barcode.js';

const f = { q: '', cat: '', low: false };
const uniq = k => [...new Set(all('products').map(p => p[k]).filter(Boolean))].sort();
const isLow = p => p.track && !p.off && p.stock <= p.alert;

export function products(el, arg) {
  if (arg === 'low') f.low = true;
  set(el, html`<div class="page"><div class="head"><h1>${t('Products')}</h1>
      <label class="btn">${icon('upload')}${t('Import')}<input type="file" accept=".csv,text/csv" class="vh" data-change="impCsv"></label>
      <button type="button" class="btn" data-act="labels">${icon('barcode')}${t('Print labels')}</button><button type="button" class="btn" data-act="prodCsv">${icon('download')}${t('Export')}</button><button type="button" class="btn go" data-act="prod">${icon('plus')}${t('Add product')}</button></div>
    <div class="filters"><input type="search" value="${f.q}" data-input="pf" data-k="q" placeholder="${t('Name, barcode or brand')}" aria-label="${t('Name, barcode or brand')}">
      <select data-change="pf" data-k="cat" aria-label="${t('Category')}"><option value="">${t('All categories')}</option>${uniq('category').map(c => html`<option ${raw(c === f.cat ? 'selected' : '')}>${c}</option>`)}</select>
      <label class="check"><input type="checkbox" ${raw(f.low ? 'checked' : '')} data-change="pf" data-k="low"><span>${t('Low stock only')}</span></label></div><div id="plist"></div></div>`);
  plist();
}
function plist() {
  const q = f.q.trim().toLowerCase(), l = all('products').filter(p => hit(p, q) && (!f.cat || p.category === f.cat) && (!f.low || isLow(p)));
  const rows = grouped(l).sort((a, b) => a.name.localeCompare(b.name)), n = 300;
  const range = (g, k) => { const v = g.rows.map(p => p[k]), lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? fmt(lo) : `${fmt(lo)} – ${fmt(hi)}`; };
  set($('#plist'), html`${table([[t('Product')], [t('Barcode / SKU'), 'opt'], [t('Category'), 'opt'], [t('Cost'), 'r opt'], [t('Price'), 'r'], [t('Stock'), 'r']], rows.slice(0, n).map(g => { const p = g.rows[0], tr = g.rows.filter(x => x.track), off = g.rows.every(x => x.off); return html`<tr class="tap ${off ? 'dim' : ''}" data-act="${g.gid ? 'vars' : 'prod'}" data-id="${g.gid || p.id}"><td><span class="pn">${p.img ? html`<img src="${p.img}" alt="">` : html`<i>${icon(g.gid ? 'layers' : 'box')}</i>`}<button type="button" class="link" dir="auto">${g.name}</button>${g.gid ? html`<span class="tag">${f.low && g.rows.length < 4 ? g.rows.map(vlabel).join(', ') : t('{n} kinds', { n: g.rows.length })}</span>` : ''}${off ? html`<span class="tag">${t('Hidden')}</span>` : ''}</span></td><td class="opt num">${g.gid ? '' : p.sku}</td><td class="opt" dir="auto">${p.category}</td><td class="r num opt">${range(g, 'cost')}</td><td class="r num">${range(g, 'price')}</td><td class="r num ${g.rows.some(isLow) ? 'bad' : ''}">${tr.length ? fmtQty(tr.reduce((a, x) => a + x.stock, 0)) : '—'}</td></tr>`; }),
    db.products.size ? t('Nothing matches these filters.') : html`${t('No products yet.')} <button type="button" class="link" data-act="prod">${t('Add your first product')}</button>`)}
    ${rows.length ? html`<p class="count">${rows.length > n ? t('Showing {a} of {b}. Search to find the rest.', { a: n, b: rows.length }) : t('{n} in total', { n: rows.length })}<span>${t('Stock value at cost')} <b class="num">${fmt(l.reduce((a, p) => a + (p.track ? Math.round(Math.max(0, p.stock) * p.cost) : 0), 0))}</b></span></p>` : ''}`);
}
inputs.pf = el => { f[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; plist(); };

let img;
const photo = () => html`<div class="photo"><div id="pimg">${img ? html`<img src="${img}" alt="">` : icon('image')}</div><div><label class="btn sm">${t('Choose photo')}<input type="file" accept="image/*" class="vh" data-change="pimg"></label> <button type="button" class="link" data-act="noimg">${t('Remove')}</button></div></div>`;
// Zero-rated lines on an e-invoice must say why, with one of ZATCA's codes.
const VAT_WHY = () => [['', t('Choose')], ['VATEX-SA-35', t('Medicines and medical equipment')], ['VATEX-SA-32', t('Export of goods')], ['VATEX-SA-33', t('Export of services')], ['VATEX-SA-36', t('Investment gold, silver or platinum')], ['VATEX-SA-EDU', t('Private education for citizens')], ['VATEX-SA-HEA', t('Private healthcare for citizens')]];
const zeroBox = p => html`${check(t('Zero-rated (no VAT)'), 'zero', p?.zero)}<div class="why">${field(t('Reason for zero VAT'), 'vatex', p?.vatex || '', { options: VAT_WHY(), hint: t('Needed for ZATCA e-invoices.') })}</div>`;
actions.prod = el => {
  need('stock');
  const p = db.products.get(el?.dataset.id); if (p?.gid) return actions.vars({ dataset: { id: p.gid } }); img = p?.img || '';
  modal(p ? t('Edit product') : t('Add product'), html`<form data-form="prod"><input type="hidden" name="id" value="${p?.id || ''}">
    ${p ? '' : html`<p><button type="button" class="link" data-act="vars">${icon('layers')}${t('It has sizes or colours')}</button></p>`}${photo()}
    <div class="two">${field(t('Name'), 'name', p?.name || '', { required: true, max: 90, autofocus: !p })}${field(t('Arabic name'), 'nameAr', p?.nameAr || '', { max: 90, hint: t('Printed on the receipt.'), attrs: 'dir="rtl" lang="ar"' })}</div>
    <div class="two">${field(t('Barcode / SKU'), 'sku', p?.sku || '', { max: 60, cam: true, hint: t('Click here and scan. Leave empty to create one.') })}${field(t('Category'), 'category', p?.category || '', { max: 40, list: uniq('category') })}</div>
    <div class="two">${field(t('Selling price'), 'price', p ? plain(p.price) : '', { num: true, required: true })}${field(t('Cost'), 'cost', p ? plain(p.cost) : '', { num: true, hint: t('What you pay, without VAT. Used for profit.') })}</div>
    <div class="two">${field(t('Stock'), 'stock', p ? fmtQty(p.stock) : '0', { num: true })}${field(t('Warn when stock reaches'), 'alert', p ? fmtQty(p.alert) : '5', { num: true })}</div>
    ${field(t('Brand'), 'brand', p?.brand || '', { max: 40, list: uniq('brand') })}
    ${check(t('Track stock'), 'track', p ? p.track : true, t('Turn off for services.'))}${zeroBox(p)}${check(t('Hide from POS'), 'off', p?.off)}
    <div class="acts">${p ? html`<button type="button" class="btn" data-act="labels" data-id="${p.id}">${icon('barcode')}${t('Print labels')}</button>` : ''}<button class="btn go">${t('Save product')}</button></div></form>`);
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
function newSku(taken = new Set(all('products').map(p => p.sku))) {
  let s;
  do { s = `20${String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(10, '0').slice(-10)}`; s += eanCheck(s); } while (taken.has(s));
  taken.add(s); return s;
}
forms.prod = async v => {
  need('stock');
  const old = db.products.get(v.id), sku = v.sku.trim() || newSku();
  if (!v.name.trim()) fail(t('Enter a name.'));
  const clash = all('products').find(p => p.id !== v.id && p.sku.toLowerCase() === sku.toLowerCase());
  if (clash) fail(t('{x} already uses this barcode.', { x: pname(clash) }));
  const id = old?.id || uid();
  await commit({ products: [{ ...old, id, vatex: v.zero ? v.vatex : '', name: v.name.trim(), nameAr: v.nameAr.trim(), sku, category: v.category.trim(), brand: v.brand.trim(), price: amount(v.price, t('Selling price')), cost: amount(v.cost, t('Cost'), { empty: 0 }),
    stock: num(v.stock, t('Stock')), alert: num(v.alert, t('Warn when stock reaches')), track: !!v.track, zero: !!v.zero, off: !!v.off, img }] });
  closeTop(); if ($('#plist')) products($('#main')); toast(t('Product saved'));
  if (!old) document.dispatchEvent(new CustomEvent('fp:newProduct', { detail: id }));
};

/* ---------- sizes and colours: every combination is a product row of its own, joined by `gid` ---------- */
let vr = new Map(), vg = '';
const split = v => [...new Set((v || '').split(/[,،;\n]/).map(x => x.trim()).filter(Boolean))];
const vkey = (c, z) => `${c}|${z}`;
const members = gid => all('products').filter(p => p.gid === gid);
actions.vars = el => {
  need('stock'); closeTop();
  vg = el.dataset.id || ''; const l = vg ? members(vg) : [], p = l[0]; img = p?.img || '';
  vr = new Map(l.map(x => [vkey(x.v.colour, x.v.size), { id: x.id, sku: x.sku, price: x.price === p.price ? '' : plain(x.price), stock: fmtQty(x.stock) }]));
  const on = l.filter(x => !x.off).length ? l.filter(x => !x.off) : l, axis = k => [...new Set(on.map(x => x.v[k]).filter(Boolean))].join(', ');
  modal(p ? t('Edit product') : t('Product with sizes or colours'), html`<form data-form="vars">${photo()}
    <div class="two">${field(t('Name'), 'name', p?.base || '', { required: true, max: 70, autofocus: !p })}${field(t('Arabic name'), 'nameAr', p?.baseAr || '', { max: 70, attrs: 'dir="rtl" lang="ar"' })}</div>
    <div class="two">${field(t('Colours'), 'colours', axis('colour'), { max: 300, hint: t('Separate with commas: Red, Blue, Black'), attrs: 'data-input="vax"' })}${field(t('Sizes'), 'sizes', axis('size'), { max: 300, hint: t('Separate with commas: S, M, L'), attrs: 'data-input="vax"' })}</div>
    <div class="two">${field(t('Selling price'), 'price', p ? plain(p.price) : '', { num: true, required: true, hint: t('You can change it for each kind below.'), attrs: 'data-input="vpr"' })}${field(t('Cost'), 'cost', p ? plain(p.cost) : '', { num: true, hint: t('What you pay, without VAT. Used for profit.') })}</div>
    <div id="vtab"></div>
    <div class="two">${field(t('Category'), 'category', p?.category || '', { max: 40, list: uniq('category') })}${field(t('Brand'), 'brand', p?.brand || '', { max: 40, list: uniq('brand') })}</div>
    ${field(t('Warn when stock reaches'), 'alert', p ? fmtQty(p.alert) : '2', { num: true })}${zeroBox(p)}${check(t('Hide from POS'), 'off', p && l.every(x => x.off))}
    <div class="acts">${p ? html`<button type="button" class="btn" data-act="varLabels">${icon('barcode')}${t('Print labels')}</button>` : ''}<button class="btn go">${t('Save product')}</button></div></form>`);
  vtab();
};
const combos = fm => { const c = split(fm.elements.colours.value), z = split(fm.elements.sizes.value); return c.length || z.length ? (c.length ? c : ['']).flatMap(a => (z.length ? z : ['']).map(b => [a, b])) : []; };
function vtab() {
  const fm = $('[data-form=vars]'), l = combos(fm);
  l.forEach(([c, z]) => { const k = vkey(c, z); if (!vr.has(k)) vr.set(k, { sku: '', price: '', stock: '0' }); });
  const cell = (k, r, f1, label, ph, at = 'inputmode="decimal"') => html`<td><input class="num ${f1 === 'sku' ? 'code' : 'short'}" value="${r[f1]}" placeholder="${ph}" data-input="vc" data-k="${k}" data-f="${f1}" aria-label="${label}" ${raw(at)}></td>`;
  set($('#vtab'), l.length > 200 ? html`<p class="bad">${t('At most {n} kinds for one product.', { n: 200 })}</p>` : table([[t('Kind')], [t('Stock')], [t('Price')], [t('Barcode / SKU')]], l.map(([c, z]) => { const k = vkey(c, z), r = vr.get(k), n = [c, z].filter(Boolean).join(' / '); return html`<tr><td dir="auto">${n}</td>${cell(k, r, 'stock', `${t('Stock')} ${n}`, '0')}${cell(k, r, 'price', `${t('Price')} ${n}`, fm.elements.price.value || '0.00')}${cell(k, r, 'sku', `${t('Barcode / SKU')} ${n}`, t('Automatic'), 'autocomplete="off"')}</tr>`; }), t('Write the colours or sizes above.')));
}
inputs.vax = () => vtab();
inputs.vpr = el => document.querySelectorAll('[data-f=price]').forEach(i => { i.placeholder = el.value || '0.00'; });
inputs.vc = el => { vr.get(el.dataset.k)[el.dataset.f] = el.value; };
actions.varLabels = async () => { const l = members(vg).filter(p => !p.off); (await import('./labels.js')).openLabels(l); };
const full = (base, c, z) => `${base} ${[c, z].filter(Boolean).join(' / ')}`;
forms.vars = async (v, fm) => {
  need('stock'); const l = combos(fm), base = v.name.trim(), baseAr = v.nameAr.trim(), gid = vg || uid(), old = members(vg), taken = new Set(all('products').map(p => p.sku)), seen = new Set();
  if (!base) fail(t('Enter a name.')); if (!l.length) fail(t('Write the colours or sizes above.')); if (l.length > 200) fail(t('At most {n} kinds for one product.', { n: 200 }));
  const price = amount(v.price, t('Selling price')), cost = amount(v.cost, t('Cost'), { empty: 0 }), alert = num(v.alert, t('Warn when stock reaches'));
  const rows = l.map(([c, z]) => {
    const r = vr.get(vkey(c, z)), o = db.products.get(r.id), n = full(base, c, z), sku = r.sku.trim() || newSku(taken), low = sku.toLowerCase();
    const clash = all('products').find(p => p.id !== r.id && p.sku.toLowerCase() === low); if (clash) fail(t('{x} already uses this barcode.', { x: pname(clash) }));
    if (seen.has(low)) fail(t('{x} already uses this barcode.', { x: n })); seen.add(low);
    return { ...o, id: o?.id || uid(), gid, base, baseAr, v: { colour: c, size: z }, name: n, nameAr: baseAr ? full(baseAr, c, z) : '', sku, category: v.category.trim(), brand: v.brand.trim(), price: r.price.trim() ? amount(r.price, n) : price, cost: o && plain(o.cost) !== plain(old[0].cost) ? o.cost : cost,
      stock: num(r.stock, n), alert, track: true, zero: !!v.zero, vatex: v.zero ? v.vatex : '', off: !!v.off, img };
  });
  // A kind that was taken off the list has past sales, so it is hidden and not deleted.
  const gone = old.filter(o => !rows.some(r => r.id === o.id)).map(o => ({ ...o, off: true }));
  await commit({ products: [...rows, ...gone] }); closeTop(); if ($('#plist')) products($('#main')); toast(t('Product saved')); if (!old.length) document.dispatchEvent(new CustomEvent('fp:newProduct', {}));
};

const COLS = ['name', 'name_ar', 'barcode', 'category', 'brand', 'price', 'cost', 'stock', 'alert', 'track_stock', 'zero_rated', 'group', 'colour', 'size'];
actions.prodCsv = () => saveFile(`fast-pos-products-${dayKey(Date.now())}.csv`, toCsv([COLS, ...all('products').map(p => [p.name, p.nameAr, p.sku, p.category, p.brand, plain(p.price), plain(p.cost), p.stock, p.alert, p.track ? 1 : 0, p.zero ? 1 : 0, p.gid ? p.base : '', p.v?.colour || '', p.v?.size || ''])]));
inputs.impCsv = async el => {
  need('stock');
  const file = el.files[0]; if (!file) return; el.value = '';
  const [head, ...rows] = parseCsv(await file.text()), ix = Object.fromEntries((head || []).map((h, i) => [h.trim().toLowerCase(), i]));
  if (ix.name === undefined || ix.price === undefined) fail(t('The file needs at least the columns name and price. Use Export to get a sample.'));
  const bySku = new Map(all('products').map(p => [p.sku.toLowerCase(), p])), seen = new Set(), out = [], taken = new Set(all('products').map(p => p.sku)), gids = new Map(all('products').filter(p => p.gid).map(p => [p.base.toLowerCase(), p.gid]));
  rows.forEach((r, n) => {
    const g = k => (ix[k] === undefined ? undefined : (r[ix[k]] || '').trim()), bad = c => fail(t('Row {n}: check {c}. Nothing was imported.', { n: n + 2, c }));
    if (!g('name')) bad('name');
    const sku = g('barcode') || newSku(taken), old = bySku.get(sku.toLowerCase());
    if (seen.has(sku.toLowerCase())) bad('barcode'); seen.add(sku.toLowerCase());
    const money = (k, d) => { const s = g(k); if (!s) return d; const m = toMinor(s); if (Number.isNaN(m) || m < 0) bad(k); return m; };
    const qty = (k, d) => { const s = g(k); if (!s) return d; const m = parseNum(s); if (Number.isNaN(m)) bad(k); return m; };
    if (!g('price')) bad('price');
    // Rows that share a group name are the sizes and colours of one product.
    const base = g('group'), c = g('colour') || '', z = g('size') || ''; let kind = {};
    if (base && (c || z)) { const k = base.toLowerCase(); if (!gids.has(k)) gids.set(k, uid()); kind = { gid: gids.get(k), base, baseAr: old?.baseAr || '', v: { colour: c, size: z } }; }
    out.push({ ...old, ...kind, id: old?.id || uid(), img: old?.img || '', off: old?.off || false, name: g('name'), nameAr: g('name_ar') ?? old?.nameAr ?? '', sku, category: g('category') ?? old?.category ?? '', brand: g('brand') ?? old?.brand ?? '',
      price: money('price'), cost: money('cost', old?.cost || 0), stock: qty('stock', old?.stock || 0), alert: qty('alert', old?.alert ?? 5), track: g('track_stock') ? g('track_stock') !== '0' : old?.track ?? true, zero: g('zero_rated') ? g('zero_rated') !== '0' : old?.zero ?? false });
  });
  if (!out.length) fail(t('The file has no products.'));
  await commit({ products: out }); products($('#main')); toast(t('{n} products imported', { n: out.length }));
};
