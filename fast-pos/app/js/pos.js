import { db, all, commit, shop, uid, nextNo } from './db.js';
import { price, settle, fmt, fmtQty, plain, parseNum, toMinor } from './core.js';
import { html, raw, icon, MARK, $, $$, set, actions, forms, inputs, modal, field, fail, toast, closeTop, closeAll, confirmBox } from './ui.js';
import { t, lang } from './i18n.js';
import { me, isAdmin, tax, cur, pname, register, customerDue, METHODS, methodName, when } from './session.js';
import { openRegister, amount } from './register.js';
import { showReceipt } from './receipt.js';

const KEY = 'fp-cart';
const blank = () => ({ lines: [], customerId: '', discount: null, shipping: 0, note: '', from: null });
let cart = blank(), cat = '', brand = '', query = '', busy = false;
try { cart = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* unreadable cart: start empty */ }
const save = () => localStorage.setItem(KEY, JSON.stringify(cart));
const priced = () => price(cart, tax());
const mayDiscount = () => isAdmin() || shop().cashierDiscount;

/* ---------- products ---------- */
const inCart = pid => cart.lines.reduce((a, l) => a + (l.pid === pid ? l.qty : 0), 0);
const active = () => all('products').filter(p => !p.off);

const hit = (p, q) => !q || [p.name, p.nameAr, p.sku, p.brand].some(x => x && x.toLowerCase().includes(q));
const matches = p => (!cat || p.category === cat) && (!brand || p.brand === brand) && hit(p, query.trim().toLowerCase());
function room(p, want, current = 0) {
  if (!p || !p.track || shop().oversell) return;
  if (inCart(p.id) - current + want > p.stock + 1e-9) fail(t('Only {n} left of {x}', { n: fmtQty(p.stock), x: pname(p) }));
}
function add(p) {
  const l = cart.lines.find(x => x.pid === p.id && x.price === p.price && !x.note && !x.disc);
  room(p, (l?.qty || 0) + 1, l?.qty || 0);
  if (l) l.qty = Math.round((l.qty + 1) * 1000) / 1000;
  else cart.lines.push({ id: uid(), pid: p.id, name: p.name, nameAr: p.nameAr || '', sku: p.sku, qty: 1, price: p.price, cost: p.cost, zero: !!p.zero, disc: null, note: '' });
  draw(l?.id || cart.lines.at(-1).id);
}
function clearFind() { query = ''; const f = $('#find'); if (f) f.value = ''; suggest(); grid(); }
/** Exact barcode first. Otherwise treat the text as a search and add it when only one product fits. */
export function scan(code) {
  const c = code.trim().toLowerCase(); if (!c) return;
  const exact = active().filter(p => p.sku?.toLowerCase() === c), list = exact.length ? exact : active().filter(p => hit(p, c));
  if (!list.length) fail(t('No product matches “{x}”', { x: code.trim() }));
  if (list.length > 1) { const f = $('#find'); query = f.value = code.trim(); grid(); suggest(); f.focus(); return; }
  try { add(list[0]); } finally { clearFind(); }
}

/* ---------- drawing ---------- */
const wide = matchMedia('(min-width:900px)');
const TILES = 'fp-tiles';
const tile = (act, ic, label, tone, extra = '') => html`<button type="button" class="tile ${tone} ${extra}" data-act="${act}">${icon(ic)}<span>${label}</span></button>`;
const tiles = () => html`${tile('goBack', 'rewind', t('Go back'), 'sky')}${tile('logout', 'logout', t('Sign out'), '')}${tile('recent', 'clock', t('Recent sales'), 'vio')}
  ${register() ? tile('register', 'xbox', t('Close shift'), 'red') : tile('register', 'play', t('Open shift'), 'grn')}${tile('shift', 'briefcase', t('Shift details'), 'grn')}${tile('calc', 'calc', t('Calculator'), 'grn')}
  ${isAdmin() ? tile('findRet', 'back', t('Sale return'), 'red') : ''}${tile('help', 'help', t('Help'), 'grn')}${tile('theme', 'palette', t('Theme'), 'gold')}
  ${document.fullscreenEnabled ? tile('full', 'full', t('Full screen'), 'vio') : ''}${tile('held', 'held', t('Held sales'), 'gry', 'held')}${tile('expense', 'wallet', t('Add expense'), 'gold')}`;

export function render(el) {
  const cats = [...new Set(active().map(p => p.category).filter(Boolean))].sort();
  const brands = [...new Set(active().map(p => p.brand).filter(Boolean))].sort();
  if (!cats.includes(cat)) cat = ''; if (!brands.includes(brand)) brand = '';
  const open = localStorage.getItem(TILES) !== '0';
  set(el, html`<div class="pos">
    <section class="phead" aria-label="${t('Tools')}">
      <div class="ptop"><span>${t('Location')}:</span><b dir="auto">${(lang() === 'ar' && shop().nameAr) || shop().name}</b>
        <button type="button" class="sq" data-act="browse" aria-label="${t('Browse products')}">${icon('boxes')}</button><button type="button" class="sq" data-act="tiles" aria-expanded="${open}" aria-controls="tiles" aria-label="${t('Tools')}">${icon('menu')}</button></div>
      <div class="tiles ${open ? '' : 'shut'}" id="tiles">${tiles()}</div>
    </section>
    <section class="slip" aria-label="${t('Current sale')}">
      <div class="entry">
        <div class="combo who"><span class="cap">${icon('users')}</span><button type="button" class="cust" data-act="pickCust"></button><button type="button" class="cap plus" data-act="newCust" aria-label="${t('Add customer')}" title="${t('Add customer')}">${icon('plus')}</button></div>
        <div class="combo"><input id="scan" type="text" placeholder="${t('Search by barcode')}" aria-label="${t('Search by barcode')}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></div>
        <div class="combo named"><input id="find" type="search" value="${query}" placeholder="${t('Search by product name')}" aria-label="${t('Search by product name')}" data-input="find" autocomplete="off" enterkeyhint="done">${isAdmin() ? html`<button type="button" class="cap plus" data-act="prod" aria-label="${t('Add product')}" title="${t('Add product')}">${icon('plus')}</button>` : ''}<div class="sugg" id="sugg" hidden></div></div>
      </div>
      <div class="lines" id="lines"></div>
      <div class="sums" id="sums"></div>
    </section>
    <section class="shelf" aria-label="${t('Products')}">
      <div class="shelftop"><b>${t('Products')}</b><button type="button" class="sq" data-act="browse" aria-label="${t('Close')}">${icon('x')}</button></div>
      <div class="cats">${brands.length ? html`<select data-change="brand" aria-label="${t('Brand')}"><option value="">${t('All brands')}</option>${brands.map(b => html`<option ${raw(b === brand ? 'selected' : '')}>${b}</option>`)}</select>` : ''}${['', ...cats].map(c => html`<button type="button" data-act="cat" data-id="${c}" aria-pressed="${c === cat}">${c || t('All')}</button>`)}</div>
      <div class="grid" id="grid"></div>
      <button type="button" class="bar" data-act="browse"></button>
    </section>
    <div class="till">
      <div class="soft">
        <button type="button" class="act stop" data-act="cancel">${icon('trash')}<span>${t('Clear')}</span></button>
        <button type="button" class="act" data-act="draft">${icon('file')}<span>${t('Draft')}</span></button>
        <button type="button" class="act" data-act="quote">${icon('quote')}<span>${t('Quotation')}</span></button>
        <button type="button" class="act" data-act="hold">${icon('pause')}<span>${t('Hold')}</span></button>
        <button type="button" class="act" data-act="pay" data-id="credit">${icon('credit')}<span>${t('Credit sale')}</span></button>
      </div>
      <div class="paybar">
        <div class="payable"><span>${t('Total payable')}</span><b id="total"></b></div>
        <div class="pays">
          <button type="button" class="pay" data-act="pay" data-id="split">${icon('split')}${t('Split')}</button>
          <button type="button" class="pay" data-act="pay" data-id="card">${icon('card')}${t('Card')}</button>
          <button type="button" class="pay go" data-act="pay" data-id="cash">${icon('cash')}${t('Cash')}</button>
        </div>
      </div>
    </div>
  </div>`);
  grid(); draw();
}
/** On a phone the product grid is behind a button, so name search answers with a list under the box. */
function suggest() {
  const box = $('#sugg'); if (!box) return;
  const q = query.trim().toLowerCase(), l = q && !wide.matches ? active().filter(p => hit(p, q)).sort((a, b) => pname(a).localeCompare(pname(b))).slice(0, 8) : [];
  box.hidden = !q || wide.matches;
  set(box, l.length ? l.map(p => html`<button type="button" data-act="add" data-id="${p.id}"><b dir="auto">${pname(p)}</b><span>${p.track ? (p.stock <= 0 ? t('Sold out') : t('{n} left', { n: fmtQty(p.stock) })) : ''}</span><em class="num">${fmt(p.price)}</em></button>`) : html`<div class="empty">${t('No product matches your search.')}</div>`);
}

function grid() {
  const box = $('#grid'); if (!box) return;
  const list = active().filter(matches).sort((a, b) => pname(a).localeCompare(pname(b)));
  if (!list.length) {
    set(box, html`<div class="empty">${active().length ? html`${t('No product matches your search.')} <button type="button" class="link" data-act="resetFind">${t('Show all products')}</button>` : html`${t('No products yet.')} ${isAdmin() ? html`<a href="#/products">${t('Add your first product')}</a>` : ''}`}</div>`);
    return;
  }
  const cap = 240;
  set(box, html`${list.slice(0, cap).map(p => {
    const n = inCart(p.id), out = p.track && p.stock <= 0, low = p.track && !out && p.stock <= p.alert;
    return html`<button type="button" class="item ${out ? 'out' : ''} ${p.img ? '' : 'noimg'}" data-act="add" data-id="${p.id}">
      ${p.img ? html`<img src="${p.img}" alt="" loading="lazy">` : ''}
      <span class="nm" dir="auto">${pname(p)}</span>
      <span class="shelf-edge"><b class="price">${fmt(p.price)}</b><span class="st ${low ? 'low' : ''}">${!p.track ? '' : out ? t('Sold out') : t('{n} left', { n: fmtQty(p.stock) })}</span></span>
      ${n ? html`<i class="n">${fmtQty(n)}</i>` : ''}</button>`;
  })}${list.length > cap ? html`<div class="empty">${t('Showing {a} of {b}. Search to find the rest.', { a: cap, b: list.length })}</div>` : ''}`);
}

function draw(hot) {
  save();
  if (!$('#lines')) return;
  const p = priced(), c = db.customers.get(cart.customerId), empty = !cart.lines.length;
  if (cart.customerId && !c) cart.customerId = '';
  const due = c ? customerDue(c.id) : 0;
  set($('.cust'), html`<span><b dir="auto">${c ? c.name : t('Walk-in customer')}</b>${c ? html`<small>${c.phone || ''}${due ? html` <em>${t('Owes {x}', { x: fmt(due) })}</em>` : ''}</small>` : ''}</span>${icon('down')}`);
  set($('#lines'), html`<table><thead><tr><th><span class="hd">${t('Product')}<button type="button" class="tip" data-act="lineHelp" aria-label="${t('Help')}">${icon('info')}</button></span></th><th>${t('Quantity')}</th><th class="r">${t('Price')}</th><th class="r">${t('Subtotal')}</th><th><button type="button" class="ibtn stop" data-act="cancel" aria-label="${t('Clear')}" title="${t('Clear')}" ${raw(empty ? 'disabled' : '')}>${icon('x')}</button></th></tr></thead><tbody>${p.lines.map(l => html`<tr class="${l.id === hot ? 'hot' : ''}">
      <td><button type="button" class="ln" data-act="line" data-id="${l.id}"><b dir="auto">${pname(l)}</b>${l.lineDisc || l.note ? html`<small>${l.lineDisc ? html`<em>−${fmt(l.lineDisc)}</em> ` : ''}<span dir="auto">${l.note}</span></small>` : ''}</button></td>
      <td><div class="qty"><button type="button" data-act="dec" data-id="${l.id}" aria-label="${t('Less')}">${icon('minus')}</button><input inputmode="decimal" value="${fmtQty(l.qty)}" data-change="qty" data-id="${l.id}" aria-label="${t('Quantity')}"><button type="button" data-act="inc" data-id="${l.id}" aria-label="${t('More')}">${icon('plus')}</button></div></td>
      <td class="r num pr">${fmt(l.price)}</td><td class="r num">${fmt(l.net)}</td>
      <td><button type="button" class="ibtn" data-act="rm" data-id="${l.id}" aria-label="${t('Remove')} ${pname(l)}">${icon('x')}</button></td></tr>`)}</tbody></table>
    ${empty ? html`<div class="wm">${shop().logo ? html`<img src="${shop().logo}" alt="">` : MARK}<p>${t('Scan or tap a product to start the sale.')}</p></div>` : ''}`);
  const adj = (act, label, v, sign = '') => html`<button type="button" class="adj" data-act="${act}"><span>${label}</span><b>${v ? sign + fmt(v) : html`<u>${t('Add')}</u>`}</b></button>`;
  set($('#sums'), html`<div class="adj"><span>${t('Items')}</span><b>${fmtQty(p.count)}</b></div><div class="adj"><span>${t('Subtotal')}</span><b>${fmt(p.subtotal)}</b></div>
    ${adj('disc', t('Discount'), p.discount, '−')}${adj('ship', t('Delivery'), p.shipping)}
    ${tax().on ? html`<div class="adj"><span>${tax().inclusive ? t('VAT included') : t('VAT')} ${tax().rate}%</span><b>${fmt(p.vat)}</b></div>` : ''}
    <button type="button" class="adj" data-act="note"><span>${t('Note')}</span><b class="nt" dir="auto">${cart.note || html`<u>${t('Add')}</u>`}</b></button>`);
  set($('#total'), html`<small>${cur()}</small> ${fmt(p.total)}`);
  set($('.bar'), html`${icon('cart')}<span>${t('{n} items', { n: fmtQty(p.count) })}</span><b>${cur()} ${fmt(p.total)}</b>`);
  $$('.till .act, .till .pay').forEach(b => { b.disabled = empty; });
  const h = all('sales').filter(s => s.type === 'hold').length;
  $('.held').dataset.n = h || '';
  $('.hot')?.scrollIntoView({ block: 'nearest' });
  $$('.item').forEach(b => { const n = inCart(b.dataset.id); let i = $('.n', b); if (!n) i?.remove(); else { if (!i) { i = document.createElement('i'); i.className = 'n'; b.append(i); } i.textContent = fmtQty(n); } });
}

/* ---------- cart editing ---------- */
const line = id => cart.lines.find(l => l.id === id);
inputs.find = el => { query = el.value; grid(); suggest(); };
inputs.brand = el => { brand = el.value; grid(); };
actions.cat = el => { cat = el.dataset.id; $$('.cats button').forEach(b => b.setAttribute('aria-pressed', b === el)); grid(); };
actions.resetFind = () => { query = cat = brand = ''; render($('#main')); };
actions.add = el => { const p = db.products.get(el.dataset.id); if (!p) return; const typed = !!el.closest('.sugg'); try { add(p); } finally { if (typed) clearFind(); } };
actions.inc = el => { const l = line(el.dataset.id); room(db.products.get(l.pid), l.qty + 1, l.qty); l.qty = Math.round((l.qty + 1) * 1000) / 1000; draw(); };
actions.dec = el => { const l = line(el.dataset.id); l.qty = Math.round((l.qty - 1) * 1000) / 1000; if (l.qty <= 0) cart.lines = cart.lines.filter(x => x !== l); draw(); };
actions.rm = el => { cart.lines = cart.lines.filter(l => l.id !== el.dataset.id); draw(); };
inputs.qty = el => {
  const l = line(el.dataset.id), q = Math.round(parseNum(el.value) * 1000) / 1000;
  try {
    if (!(q > 0) || q > 99999) fail(t('Enter a quantity above zero.'));
    room(db.products.get(l.pid), q, l.qty); l.qty = q;
  } finally { draw(); }
};
actions.browse = () => { if ($('.pos').classList.toggle('browse')) clearFind(); };
actions.tiles = el => { const shut = $('#tiles').classList.toggle('shut'); el.setAttribute('aria-expanded', !shut); localStorage.setItem(TILES, shut ? '0' : '1'); };
actions.goBack = () => { location.hash = isAdmin() ? '#/home' : '#/sales'; };
actions.lineHelp = () => toast(t('Tap a product name to change its price, discount or note.'));
// A product added from here goes straight into the sale. With no stock entered yet it only appears in the list.
document.addEventListener('fp:newProduct', e => { if (!$('.pos')) return; const p = db.products.get(e.detail); render($('#main')); if (p && !p.off && (!p.track || p.stock >= 1 || shop().oversell)) add(p); });
actions.cancel = async () => { if (await confirmBox(t('Clear this sale?'), t('All items will be removed from the cart.'), t('Clear sale'))) { cart = blank(); draw(); } };

const discFields = d => html`<div class="two">${field(t('Discount'), 'value', d ? (d.type === 'pct' ? d.value : plain(d.value)) : '', { num: true, autofocus: true })}${field(t('Type'), 'type', d?.type || 'amt', { options: [['amt', cur()], ['pct', '%']] })}</div>`;
const readDisc = v => {
  if (!v.value.trim()) return null;
  const n = v.type === 'pct' ? parseNum(v.value) : toMinor(v.value);
  if (Number.isNaN(n) || n < 0 || (v.type === 'pct' && n > 100)) fail(t('Enter a valid discount.'));
  return n ? { type: v.type, value: n } : null;
};
const apply = () => html`<div class="acts"><button class="btn go">${t('Apply')}</button></div>`;
actions.disc = () => { if (!mayDiscount()) fail(t('Your account cannot give discounts.')); modal(t('Discount'), html`<form data-form="disc">${discFields(cart.discount)}${apply()}</form>`, { size: 'sm' }); };
forms.disc = v => { cart.discount = readDisc(v); closeTop(); draw(); };
actions.ship = () => modal(t('Delivery'), html`<form data-form="ship">${field(t('Delivery charge'), 'ship', cart.shipping ? plain(cart.shipping) : '', { num: true, autofocus: true })}${apply()}</form>`, { size: 'sm' });
forms.ship = v => { cart.shipping = amount(v.ship, t('Delivery charge'), { empty: 0 }); closeTop(); draw(); };
actions.note = () => modal(t('Note'), html`<form data-form="note">${field(t('Printed on the receipt'), 'note', cart.note, { area: true, autofocus: true, max: 200 })}${apply()}</form>`, { size: 'sm' });
forms.note = v => { cart.note = v.note.trim(); closeTop(); draw(); };
actions.line = el => {
  const l = line(el.dataset.id), lock = !mayDiscount();
  modal(pname(l), html`<form data-form="line"><input type="hidden" name="id" value="${l.id}">
    ${lock ? '' : html`${field(t('Unit price'), 'price', plain(l.price), { num: true, required: true })}${discFields(l.disc)}`}
    ${field(t('Note'), 'note', l.note, { max: 100, autofocus: lock, hint: t('For example a serial number or size.') })}${apply()}</form>`, { size: 'sm' });
};
forms.line = v => {
  const l = line(v.id);
  if (v.price !== undefined) { const pr = amount(v.price, t('Unit price')), d = readDisc(v); l.price = pr; l.disc = d; }
  l.note = v.note.trim(); closeTop(); draw();
};

/* ---------- customer ---------- */
const custList = q => {
  const s = q.trim().toLowerCase();
  const l = all('customers').filter(c => !s || c.name.toLowerCase().includes(s) || (c.phone || '').includes(s)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 50);
  return html`${s ? '' : html`<button type="button" data-act="setCust" data-id=""><b>${t('Walk-in customer')}</b></button>`}${l.map(c => { const d = customerDue(c.id); return html`<button type="button" data-act="setCust" data-id="${c.id}"><b dir="auto">${c.name}</b><span>${c.phone || ''}</span>${d ? html`<em>${t('Owes {x}', { x: fmt(d) })}</em>` : ''}</button>`; })}${s && !l.length ? html`<div class="empty">${t('No customer found.')} <button type="button" class="link" data-act="newCust">${t('Add customer')}</button></div>` : ''}`;
};
actions.pickCust = () => modal(t('Choose customer'), html`<input class="wide" type="search" data-input="custFind" placeholder="${t('Name or mobile')}" aria-label="${t('Name or mobile')}" autofocus><div class="pick" id="custs">${custList('')}</div>`, { size: 'sm' });
inputs.custFind = el => set($('#custs'), custList(el.value));
actions.setCust = el => { cart.customerId = el.dataset.id; closeTop(); draw(); };
/** Shared with the Customers screen. `after` receives the saved customer. */
let afterCust;
export function customerForm(c, after) {
  afterCust = after;
  modal(c ? t('Edit customer') : t('Add customer'), html`<form data-form="cust"><input type="hidden" name="id" value="${c?.id || ''}">
    ${field(t('Name'), 'name', c?.name || '', { required: true, autofocus: true, max: 80 })}${field(t('Mobile number'), 'phone', c?.phone || '', { type: 'tel', max: 20 })}
    ${field(t('VAT number'), 'vatNo', c?.vatNo || '', { max: 15, hint: t('Only for business customers.') })}${field(t('Address'), 'address', c?.address || '', { max: 160 })}
    <div class="acts"><button class="btn go">${t('Save')}</button></div></form>`, { size: 'sm' });
}
forms.cust = async v => {
  if (!v.name.trim()) fail(t('Enter a name.'));
  const c = { ...(db.customers.get(v.id) || { id: uid(), createdAt: Date.now() }), name: v.name.trim(), phone: v.phone.trim(), vatNo: v.vatNo.trim(), address: v.address.trim() };
  await commit({ customers: [c] }); closeTop(); afterCust?.(c); toast(t('Customer saved'));
};
actions.newCust = () => customerForm(null, c => { cart.customerId = c.id; closeAll(); draw(); });

/* ---------- payment ---------- */
let pay;
actions.pay = el => {
  if (!cart.lines.length) return;
  if (!register()) return openRegister();
  const total = priced().total, m = el.dataset.id;
  if (m === 'credit' && !cart.customerId) { toast(t('Choose a customer for a credit sale.'), 'bad'); return actions.pickCust(); }
  pay = { total, credit: m === 'credit', rows: m === 'split' ? [{ method: 'cash', v: '' }, { method: 'card', v: '' }] : m === 'credit' ? [{ method: 'cash', v: '' }] : [{ method: m, v: plain(total) }] };
  modal(m === 'credit' ? t('Credit sale') : t('Payment'), html`<form data-form="pay"><div id="pay"></div></form>`, { cls: 'paybox' });
  drawPay(0);
};
const notes = total => {
  const s = new Set();
  for (const n of [1000, 5000, 10000, 20000, 50000]) { const v = Math.ceil(total / n) * n; if (v > total) s.add(v); }
  return [...s].sort((a, b) => a - b).slice(0, 4);
};
function drawPay(focus) {
  const box = $('#pay'), single = pay.rows.length === 1;
  set(box, html`<div class="due"><span>${t('Total payable')}</span><b>${cur()} ${fmt(pay.total)}</b></div>
    ${pay.rows.map((r, i) => html`<div class="prow"><div class="chips" role="group" aria-label="${t('Payment method')}">${METHODS.map(m => html`<button type="button" data-act="pm" data-i="${i}" data-id="${m}" aria-pressed="${m === r.method}">${methodName(m)}</button>`)}</div>
      <div class="pin"><input class="num" inputmode="decimal" value="${r.v}" data-input="pv" data-i="${i}" aria-label="${t('Amount')}" placeholder="0.00">
      <button type="button" class="btn sm" data-act="rest" data-i="${i}">${t('Rest')}</button>${single ? '' : html`<button type="button" class="ibtn" data-act="prm" data-i="${i}" aria-label="${t('Remove')}">${icon('x')}</button>`}</div></div>`)}
    ${single && pay.rows[0].method === 'cash' && !pay.credit ? html`<div class="notes"><button type="button" data-act="tender" data-id="${pay.total}">${t('Exact')}</button>${notes(pay.total).map(n => html`<button type="button" data-act="tender" data-id="${n}">${fmt(n).replace('.00', '')}</button>`)}</div>` : ''}
    <button type="button" class="link" data-act="padd">${icon('plus')}${t('Add another payment')}</button>
    <div class="result" role="status"></div><div class="acts"><button class="btn go lg" id="paygo"></button></div>`);
  payResult();
  if (focus != null) { const i = $$('[data-input=pv]', box)[focus]; i?.focus(); i?.select(); }
}
const readPay = () => pay.rows.map(r => ({ method: r.method, amount: r.v.trim() ? toMinor(r.v) : 0 }));
function payResult() {
  const rows = readPay(), bad = rows.some(r => Number.isNaN(r.amount) || r.amount < 0);
  const s = bad ? { error: 'bad' } : settle(pay.total, rows), out = $('#pay .result'), go = $('#paygo');
  const c = db.customers.get(cart.customerId);
  out.className = 'result'; go.disabled = !!s.error;
  if (s.error) { out.textContent = s.error === 'overpaid' ? t('Card and transfer cannot be more than the total.') : t('Enter a valid amount.'); out.classList.add('bad'); set(go, t('Complete sale')); return; }
  if (s.due > 0) {
    set(out, html`<span>${c ? t('{c} will owe', { c: c.name }) : t('Still to pay')}</span><b>${fmt(s.due)}</b>`); out.classList.add('warn');
    set(go, c ? t('Complete with {x} on credit', { x: fmt(s.due) }) : t('Complete sale')); go.disabled = !c;
  } else { set(out, html`<span>${t('Change to give')}</span><b>${fmt(s.change)}</b>`); if (s.change) out.classList.add('ok'); set(go, html`${icon('check')}${t('Complete sale')}`); }
}
inputs.pv = el => { pay.rows[el.dataset.i].v = el.value; payResult(); };
actions.pm = el => { pay.rows[el.dataset.i].method = el.dataset.id; drawPay(+el.dataset.i); };
actions.rest = el => { const i = +el.dataset.i, others = readPay().reduce((a, r, k) => a + (k === i || Number.isNaN(r.amount) ? 0 : r.amount), 0); pay.rows[i].v = plain(Math.max(0, pay.total - others)); drawPay(i); };
actions.prm = el => { pay.rows.splice(el.dataset.i, 1); drawPay(0); };
actions.padd = () => { pay.rows.push({ method: 'card', v: '' }); drawPay(pay.rows.length - 1); };
actions.tender = el => { pay.rows[0].v = plain(+el.dataset.id); drawPay(0); };

const snapshot = p => ({ customerId: cart.customerId, note: cart.note, by: me().id, cashier: me().name, subtotal: p.subtotal, discount: p.discount, discountRule: cart.discount,
  shipping: p.shipping, vat: p.vat, total: p.total, vatRate: tax().on ? tax().rate : 0, vatNo: tax().on ? shop().vatNo : '', seller: shop().name,
  lines: p.lines.map(({ id, after, ...l }) => ({ ...l, cost: db.products.get(l.pid)?.cost ?? l.cost })) });

forms.pay = async () => {
  if (busy) return; busy = true;
  try {
    const p = priced(), reg = register();
    if (!reg) fail(t('Open a shift first.'));
    if (p.total !== pay.total) { pay.total = p.total; drawPay(0); fail(t('The total changed. Check the payment again.')); }
    const s = settle(p.total, readPay());
    if (s.error) fail(t('Enter a valid amount.'));
    if (s.due > 0 && !db.customers.has(cart.customerId)) fail(t('Choose a customer for a credit sale.'));
    // Stock is checked again here: another tab may have sold the last one meanwhile.
    const need = new Map(); cart.lines.forEach(l => need.set(l.pid, (need.get(l.pid) || 0) + l.qty));
    const products = [];
    for (const [pid, q] of need) {
      const pr = db.products.get(pid); if (!pr?.track) continue;
      if (!shop().oversell && q > pr.stock + 1e-9) fail(t('Only {n} left of {x}', { n: fmtQty(pr.stock), x: pname(pr) }));
      products.push({ ...pr, stock: Math.round((pr.stock - q) * 1000) / 1000 });
    }
    const { no, counters } = nextNo('sale'), ts = Date.now();
    const sale = { id: uid(), no, type: 'sale', ts, registerId: reg.id, ...snapshot(p),
      payments: s.payments.map(x => ({ ...x, ts, registerId: reg.id, first: true })), change: s.change, due: s.due };
    const from = cart.from && db.sales.get(cart.from), sales = [sale], dels = {};
    if (from?.type === 'quote') sales.push({ ...from, convertedTo: no }); else if (from) dels.sales = [from.id];
    await commit({ sales, products, meta: [counters] }, dels);
    cart = blank(); closeAll(); query = ''; render($('#main')); $('#main').scrollTop = 0;
    showReceipt(sale, { fresh: true }).addEventListener('close', () => { if (matchMedia('(pointer:fine)').matches) $('#scan')?.focus(); });
  } finally { busy = false; }
};

/* ---------- hold, draft, quotation ---------- */
async function park(type, note) {
  if (!cart.lines.length) return;
  if (note !== undefined) cart.note = note;
  const old = cart.from && db.sales.get(cart.from), keep = old?.type === type && !old.convertedTo;
  const n = keep ? null : nextNo(type);
  const doc = { id: keep ? old.id : uid(), no: keep ? old.no : n.no, type, ts: Date.now(), ...snapshot(priced()), payments: [], due: 0, change: 0 };
  await commit({ sales: [doc], ...(n ? { meta: [n.counters] } : {}) }, old && !keep && old.type !== 'quote' ? { sales: [old.id] } : {});
  cart = blank(); closeAll(); render($('#main')); $('#main').scrollTop = 0;
  return doc;
}
actions.hold = () => { if (cart.lines.length) modal(t('Hold sale'), html`<form data-form="hold">${field(t('Name or note to find it later'), 'note', cart.note, { autofocus: true, max: 80 })}<div class="acts"><button class="btn go">${t('Hold')}</button></div></form>`, { size: 'sm' }); };
forms.hold = async v => { const d = await park('hold', v.note.trim()); toast(t('{no} is on hold', { no: d.no })); };
actions.draft = async () => { const d = await park('draft'); if (d) toast(t('Saved as {no}', { no: d.no })); };
actions.quote = async () => { const d = await park('quote'); if (d) showReceipt(d); };
actions.held = () => {
  const l = all('sales').filter(s => s.type === 'hold').sort((a, b) => b.ts - a.ts);
  modal(t('Held sales'), l.length ? html`<div class="pick">${l.map(s => html`<button type="button" data-act="resume" data-id="${s.id}"><b dir="auto">${s.note || db.customers.get(s.customerId)?.name || s.no}</b><span>${when(s.ts)}</span><em class="num">${fmt(s.total)}</em></button>`)}</div>` : html`<div class="empty">${t('Nothing is on hold. Use Hold to serve the next customer and come back to a sale later.')}</div>`);
};
/** Puts a held sale, draft or quotation back in the cart. */
actions.resume = async el => {
  const s = db.sales.get(el.dataset.id); if (!s || s.type === 'sale') return;
  if (cart.lines.length && cart.from !== s.id && !await confirmBox(t('Replace the current sale?'), t('The cart already has items. They will be removed.'), t('Replace'))) return;
  cart = { ...blank(), customerId: s.customerId, discount: s.discountRule, shipping: s.shipping, note: s.note, from: s.id,
    lines: s.lines.map(({ gross, lineDisc, net, vat, total, ...l }) => ({ ...l, id: uid() })) };
  save(); closeAll();
  if (location.hash === '#/pos') render($('#main')); else location.hash = '#/pos';
};
actions.recent = () => {
  const l = all('sales').filter(s => s.type === 'sale' && (isAdmin() || s.by === me().id)).sort((a, b) => b.ts - a.ts).slice(0, 20);
  modal(t('Recent sales'), l.length ? html`<div class="pick">${l.map(s => html`<button type="button" data-act="sale" data-id="${s.id}"><b>${s.no}</b><span dir="auto">${db.customers.get(s.customerId)?.name || t('Walk-in customer')}, ${when(s.ts)}</span><em class="num">${fmt(s.total)}</em></button>`)}</div>` : html`<div class="empty">${t('No sales yet.')}</div>`);
};

/* ---------- tools ---------- */
actions.full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
let calc = '';
const show = () => { const o = $('#calc'); if (o) o.textContent = calc || '0'; };
actions.calc = () => { calc = ''; modal(t('Calculator'), html`<output id="calc" dir="ltr">0</output><div class="pad" dir="ltr">${['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'].map(k => html`<button type="button" data-act="ck" data-id="${k}">${k}</button>`)}<button type="button" class="wide" data-act="ck" data-id="C">C</button></div>`, { size: 'xs', cls: 'calcbox' }); };
function evaluate(s) {
  // Two passes over the tokens (× ÷, then + −) instead of eval().
  const k = s.match(/\d*\.?\d+|[÷×−+]/g) || []; if (!k.length || /[÷×−+]$/.test(s)) return null;
  const a = [Number(k[0])], ops = [];
  for (let i = 1; i < k.length; i += 2) { const n = Number(k[i + 1]); if (k[i] === '×') a.push(a.pop() * n); else if (k[i] === '÷') a.push(a.pop() / n); else { ops.push(k[i]); a.push(n); } }
  const r = a.slice(1).reduce((x, n, i) => (ops[i] === '+' ? x + n : x - n), a[0]);
  return Number.isFinite(r) ? r : null;
}
actions.ck = el => {
  const k = el.dataset.id;
  if (k === 'C') calc = '';
  else if (k === '=') { const r = evaluate(calc); if (r !== null) calc = r < 0 ? `0−${String(Math.round(-r * 1e6) / 1e6)}` : String(Math.round(r * 1e6) / 1e6); }
  else if ('÷×−+'.includes(k)) { if (calc) calc = calc.replace(/[÷×−+]$/, '') + k; }
  else if (calc.length < 24 && !(k === '.' && /\.\d*$/.test(calc))) calc += k;
  show();
};
const KEYS = [['F2', 'Search products', () => { const f = $('#find'); f?.focus(); f?.select(); }], ['F4', 'Choose customer', () => actions.pickCust()],
  ['F6', 'Hold sale', () => actions.hold()], ['F7', 'Held sales', () => actions.held()], ['F8', 'Pay by card', () => $('[data-act=pay][data-id=card]')?.click()],
  ['F9', 'Pay by cash', () => $('[data-act=pay][data-id=cash]')?.click()], ['F10', 'Split payment', () => $('[data-act=pay][data-id=split]')?.click()]];
actions.help = () => modal(t('Help'), html`<ol class="how"><li>${t('Scan a barcode, or type part of the product name and tap it.')}</li><li class="phone">${t('The boxes button at the top opens all products with pictures.')}</li><li>${t('Tap a product name to change its price, discount or note.')}</li>
  <li>${t('Hold keeps a sale for later. Find it again in Held sales.')}</li><li>${t('Take the money with Cash or Card. Split takes both.')}</li><li>${t('At the end of the day, count the drawer and close the shift.')}</li></ol>
  <dl class="keys">${KEYS.map(([k, l]) => html`<div><dt><kbd>${k}</kbd></dt><dd>${t(l)}</dd></div>`)}<div><dt><kbd>Enter</kbd></dt><dd>${t('Add the scanned product, or complete the payment')}</dd></div></dl>`, { size: 'sm' });

export function onKey(e) {
  if (location.hash !== '#/pos' || !$('.pos')) return;
  const inDialog = !!$('dialog[open]');
  if (inDialog) {
    if ($('.calcbox') && !e.ctrlKey && !e.metaKey) { const k = { '/': '÷', '*': '×', '-': '−', Enter: '=', Backspace: 'C' }[e.key] || e.key; const b = $$('.calcbox [data-id]').find(x => x.dataset.id === k); if (b) { e.preventDefault(); b.click(); } }
    return;
  }
  const k = KEYS.find(x => x[0] === e.key);
  if (k) { e.preventDefault(); return k[2](); }
  const f = $('#scan'), box = e.target.id === 'scan' || e.target.id === 'find' ? e.target : null;
  if (box && e.key === 'Enter') { e.preventDefault(); try { scan(box.value); f.value = ''; } catch (err) { toast(err.message, 'bad'); box.select(); } return; }
  if (e.key === 'Escape' && $('.browse')) return actions.browse();
  // Barcode scanners type like a keyboard: send stray typing to the barcode box.
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !(e.key === ' ' && e.target.tagName === 'BUTTON')) { f.value = ''; f.focus(); }
}
