// Purchases, suppliers and what the shop owes them.
import { db, all, commit, uid, nextNo, exclusive } from './db.js';
import { fmt, fmtQty, plain, toMinor, parseNum, averageCost } from './core.js';
import { html, icon, $, set, actions, forms, inputs, modal, field, fail, toast, table, closeAll } from './ui.js';
import { t } from './i18n.js';
import { need, when, me, register, tax, supplierDue, METHODS, methodName } from './session.js';
import { amount } from './register.js';
import { pickField, pickStart } from './lines.js';

let tab = 'buy', pl = [];
const refresh = () => document.dispatchEvent(new Event('fp:refresh'));
const owed = p => (p.total || 0) + (p.vat || 0);
export function purchases(el, arg) {
  if (arg === 'suppliers') tab = 'sup';
  set(el, html`<div class="page"><div class="head"><h1>${t('Purchases')}</h1>${tab === 'sup' ? html`<button type="button" class="btn" data-act="supp">${icon('plus')}${t('Add supplier')}</button>` : ''}<button type="button" class="btn go" data-act="buy">${icon('plus')}${t('Add purchase')}</button></div>
    <div class="tabs">${[['buy', t('Purchases')], ['sup', t('Suppliers')]].map(([k, l]) => html`<button type="button" data-act="btab" data-id="${k}" aria-pressed="${k === tab}">${l}</button>`)}</div>
    ${tab === 'buy' ? buys() : sups()}</div>`);
}
actions.btab = el => { tab = el.dataset.id; purchases($('#main')); };
const due = v => html`<td class="r num ${v ? 'bad' : ''}">${v ? fmt(v) : ''}</td>`;
const buys = () => table([[t('No.')], [t('Date')], [t('Supplier')], [t('Supplier invoice'), 'opt'], [t('Items'), 'r opt'], [t('Total'), 'r'], [t('You owe'), 'r']], all('purchases').sort((a, b) => b.ts - a.ts).slice(0, 300).map(p => html`<tr class="tap" data-act="buyView" data-id="${p.id}"><td><button type="button" class="link">${p.no}</button></td><td>${when(p.ts)}</td><td dir="auto">${p.supplier}</td><td class="opt">${p.ref}</td><td class="r num opt">${p.lines.length}</td><td class="r num">${fmt(owed(p))}</td>${due(p.due)}</tr>`), t('No purchases yet. Add one when goods arrive: stock and cost are updated for you.'));
function sups() {
  const l = all('suppliers').map(s => ({ ...s, due: supplierDue(s.id) })).sort((a, b) => b.due - a.due || a.name.localeCompare(b.name));
  return html`${table([[t('Name')], [t('Mobile number')], [t('You owe'), 'r']], l.map(s => html`<tr class="tap" data-act="suppView" data-id="${s.id}"><td><button type="button" class="link" dir="auto">${s.name}</button></td><td class="num">${s.phone}</td>${due(s.due)}</tr>`), t('No suppliers yet. They are added when you save a purchase.'))}
    ${l.length ? html`<p class="count"><span>${t('{n} in total', { n: l.length })}</span><span>${t('Total you owe')} <b class="num">${fmt(l.reduce((a, s) => a + s.due, 0))}</b></span></p>` : ''}`;
}

/* ---------- suppliers ---------- */
actions.supp = el => {
  need('stock'); const s = db.suppliers.get(el.dataset.id);
  modal(s ? t('Edit supplier') : t('Add supplier'), html`<form data-form="supp"><input type="hidden" name="id" value="${s?.id || ''}">${field(t('Name'), 'name', s?.name || '', { required: true, autofocus: true, max: 80 })}${field(t('Mobile number'), 'phone', s?.phone || '', { type: 'tel', max: 20 })}
    ${field(t('VAT number'), 'vatNo', s?.vatNo || '', { max: 15 })}${field(t('Note'), 'note', s?.note || '', { max: 200 })}<div class="acts"><button class="btn go">${t('Save')}</button></div></form>`, { size: 'sm' });
};
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
forms.supp = async v => {
  need('stock'); if (!v.name.trim()) fail(t('Enter a name.'));
  if (all('suppliers').some(s => s.id !== v.id && sameName(s.name, v.name))) fail(t('There is already a supplier with this name.'));
  await commit({ suppliers: [{ ...db.suppliers.get(v.id), id: v.id || uid(), name: v.name.trim(), phone: v.phone.trim(), vatNo: v.vatNo.trim(), note: v.note.trim() }] });
  closeAll(); refresh(); toast(t('Supplier saved'));
};
actions.suppView = el => {
  const s = db.suppliers.get(el.dataset.id), d = supplierDue(s.id), l = all('purchases').filter(p => p.supplierId === s.id).sort((a, b) => b.ts - a.ts).slice(0, 50);
  modal(s.name, html`<p dir="auto">${[s.phone, s.vatNo && `VAT ${s.vatNo}`, s.note].filter(Boolean).join(', ')}</p>${d ? html`<div class="result warn"><span>${t('You owe')}</span><b>${fmt(d)}</b></div>` : ''}
    ${table([[t('No.')], [t('Date')], [t('Total'), 'r'], [t('You owe'), 'r']], l.map(p => html`<tr class="tap" data-act="buyView" data-id="${p.id}"><td><button type="button" class="link">${p.no}</button></td><td>${when(p.ts)}</td><td class="r num">${fmt(owed(p))}</td>${due(p.due)}</tr>`), t('No purchases from this supplier yet.'))}`,
  { foot: html`<button type="button" class="btn" data-act="supp" data-id="${s.id}">${icon('edit')}${t('Edit')}</button>${d ? html`<button type="button" class="btn go" data-act="suppPay" data-id="${s.id}">${icon('cash')}${t('Pay supplier')}</button>` : ''}` });
};
actions.suppPay = el => {
  need('stock'); const p = db.purchases.get(el.dataset.buy), s = db.suppliers.get(el.dataset.id || p.supplierId), d = p ? p.due : supplierDue(s.id);
  modal(t('Pay supplier'), html`<form data-form="suppPay"><input type="hidden" name="id" value="${s.id}"><input type="hidden" name="buy" value="${p?.id || ''}"><p>${p ? p.no : s.name}: ${t('{x} is due', { x: fmt(d) })}</p>
    ${field(t('Amount paid'), 'amount', plain(d), { num: true, required: true, autofocus: true })}${field(t('Paid by'), 'method', 'cash', { options: METHODS.map(m => [m, methodName(m)]), hint: t('Cash comes out of the open shift.') })}
    <div class="acts"><button class="btn go">${t('Save payment')}</button></div></form>`, { size: 'sm' });
};
const payment = (method, a) => ({ method, amount: a, ts: Date.now(), by: me().name, registerId: register()?.id || null });
forms.suppPay = async v => {
  need('stock'); let left = amount(v.amount, t('Amount paid'), { min: 1 }); const out = [];
  const open = v.buy ? [db.purchases.get(v.buy)] : all('purchases').filter(p => p.supplierId === v.id && p.due > 0).sort((a, b) => a.ts - b.ts);
  if (left > open.reduce((a, p) => a + p.due, 0)) fail(t('That is more than the balance due.'));
  for (const p of open) { const a = Math.min(left, p.due); if (!a) break; out.push({ ...p, due: p.due - a, payments: [...(p.payments || []), payment(v.method, a)] }); left -= a; }
  await commit({ purchases: out }); closeAll(); refresh(); toast(t('Payment saved'));
};

/* ---------- a purchase ---------- */
actions.buyView = el => {
  const p = db.purchases.get(el.dataset.id);
  modal(p.no, html`<p dir="auto">${p.supplier}${p.ref ? `, ${p.ref}` : ''}<br>${when(p.ts)}, ${p.by}</p>${table([[t('Product')], [t('Quantity'), 'r'], [t('Unit cost'), 'r'], [t('Total'), 'r']], p.lines.map(l => html`<tr><td dir="auto">${l.name}</td><td class="r num">${fmtQty(l.qty)}</td><td class="r num">${fmt(l.cost)}</td><td class="r num">${fmt(Math.round(l.qty * l.cost))}</td></tr>`))}
    <dl class="sum">${p.vat ? html`<div><dt>${t('Total without VAT')}</dt><dd>${fmt(p.total)}</dd></div><div><dt>${t('VAT')}</dt><dd>${fmt(p.vat)}</dd></div>` : ''}<div class="tot"><dt>${t('Total')}</dt><dd>${fmt(owed(p))}</dd></div>
    ${(p.payments || []).map(x => html`<div><dt>${methodName(x.method)}, ${when(x.ts)}</dt><dd>${fmt(x.amount)}</dd></div>`)}${p.due ? html`<div class="tot bad"><dt>${t('You owe')}</dt><dd>${fmt(p.due)}</dd></div>` : ''}</dl>`,
  p.due ? { foot: html`<button type="button" class="btn go" data-act="suppPay" data-buy="${p.id}">${icon('cash')}${t('Pay supplier')}</button>` } : {});
};
actions.buy = () => {
  need('stock'); pl = [];
  if (!db.products.size) fail(t('Add your products first.'));
  modal(t('Add purchase'), html`<form data-form="buy"><div class="two">${field(t('Supplier'), 'supplier', '', { required: true, max: 80, list: [...new Set([...all('suppliers').map(s => s.name), ...all('purchases').map(p => p.supplier)])] })}${field(t('Supplier invoice'), 'ref', '', { max: 40 })}</div>
    ${pickField()}<div id="buyl"></div>
    ${tax().on ? field(t('VAT on this invoice'), 'vat', '', { num: true, hint: t('Copy it from the supplier invoice. Leave empty if there is none.'), attrs: 'data-input="buyv"' }) : ''}
    <div class="result"><span>${t('Total')}</span><b id="buyt">0.00</b></div>
    <div class="two">${field(t('Payment'), 'pay', '', { required: true, attrs: 'data-change="buyPay"', options: [['', t('Choose')], ['full', t('Paid in full')], ['part', t('Paid part of it')], ['later', t('Pay later')]] })}<div id="buym" hidden>${field(t('Paid by'), 'method', 'cash', { options: METHODS.map(m => [m, methodName(m)]), hint: t('Cash comes out of the open shift.') })}</div></div>
    <div id="buyp" hidden>${field(t('Amount paid'), 'paid', '', { num: true })}</div>
    <div class="acts"><button class="btn go">${t('Save and add to stock')}</button></div></form>`);
  pickStart(p => { const l = pl.find(x => x.pid === p.id); if (l) l.qty = String((parseNum(l.qty) || 0) + 1); else pl.push({ pid: p.id, name: p.name, qty: '1', cost: plain(p.cost) }); drawBuy(); }, p => p.track);
  drawBuy();
};
inputs.buyPay = el => { $('#buym').hidden = !['full', 'part'].includes(el.value); $('#buyp').hidden = el.value !== 'part'; };
const goods = () => pl.reduce((a, l) => a + (Math.round(parseNum(l.qty) * toMinor(l.cost)) || 0), 0);
const total = () => { $('#buyt').textContent = fmt(goods() + (toMinor($('[name=vat]', $('#buyl').closest('form'))?.value) || 0)); };
function drawBuy() {
  set($('#buyl'), table([[t('Product')], [t('Quantity')], [t('Unit cost')], ['']], pl.map((l, i) => html`<tr><td dir="auto">${l.name}</td><td><input class="num short" inputmode="decimal" value="${l.qty}" data-input="bl" data-i="${i}" data-k="qty" aria-label="${t('Quantity')}"></td><td><input class="num short" inputmode="decimal" value="${l.cost}" data-input="bl" data-i="${i}" data-k="cost" aria-label="${t('Unit cost')}"></td><td><button type="button" class="ibtn" data-act="buyRm" data-i="${i}" aria-label="${t('Remove')}">${icon('x')}</button></td></tr>`), t('Search above to add the goods that arrived.')));
  if (tax().on) $('#buyl').insertAdjacentHTML('beforeend', String(html`<p class="mut">${t('Enter unit costs without VAT.')}</p>`));
  total();
}
inputs.bl = el => { pl[el.dataset.i][el.dataset.k] = el.value; total(); };
inputs.buyv = total;
actions.buyRm = el => { pl.splice(el.dataset.i, 1); drawBuy(); };
forms.buy = v => exclusive(async () => {
  need('stock'); if (!pl.length) fail(t('Add at least one product.'));
  if (!v.supplier.trim()) fail(t('Enter a name.'));
  const lines = pl.map(l => { const qty = Math.round(parseNum(l.qty) * 1000) / 1000; if (!(qty > 0)) fail(t('Check the quantity of {x}.', { x: l.name })); return { pid: l.pid, name: l.name, qty, cost: amount(l.cost, l.name) }; });
  const sum = lines.reduce((a, l) => a + Math.round(l.qty * l.cost), 0), vat = amount(v.vat, t('VAT on this invoice'), { empty: 0 }), all1 = sum + vat;
  const paid = v.pay === 'full' ? all1 : v.pay === 'part' ? amount(v.paid, t('Amount paid'), { min: 1 }) : 0;
  if (paid > all1) fail(t('That is more than the balance due.'));
  const old = all('suppliers').find(s => sameName(s.name, v.supplier)), s = old || { id: uid(), name: v.supplier.trim(), phone: '', vatNo: '', note: '' };
  const { no, counters } = nextNo('purchase');
  await commit({ purchases: [{ id: uid(), no, ts: Date.now(), by: me().name, supplier: s.name, supplierId: s.id, ref: v.ref.trim(), lines, total: sum, vat, due: all1 - paid, payments: paid ? [payment(v.method, paid)] : [] }], meta: [counters], ...(old ? {} : { suppliers: [s] }),
    products: lines.map(l => { const p = db.products.get(l.pid); return { ...p, cost: averageCost(p.stock, p.cost, l.qty, l.cost), stock: Math.round((p.stock + l.qty) * 1000) / 1000 }; }) });
  closeAll(); refresh(); toast(t('Purchase saved and stock updated'));
});
