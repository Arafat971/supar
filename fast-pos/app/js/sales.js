import { db, all, commit, uid, nextNo, till, exclusive } from './db.js';
import { fmt, fmtQty, plain, parseNum, refund, toCsv, dayKey } from './core.js';
import { html, raw, icon, $, $$, set, actions, forms, inputs, modal, field, check, fail, toast, table, saveFile, closeAll, confirmBox } from './ui.js';
import { t } from './i18n.js';
import { me, can, need, register, methodName, METHODS, when } from './session.js';
import { openRegister, amount } from './register.js';
import { showReceipt } from './receipt.js';
import { signReturn, sendNow, statusTag } from './fatoora.js';

const f = { tab: 'sale', q: '', from: '', to: '', due: false };
const mine = s => can('allSales') || s.by === me().id;
const custName = s => db.customers.get(s.customerId)?.name || t('Walk-in customer');
const inRange = ts => (!f.from || dayKey(ts) >= f.from) && (!f.to || dayKey(ts) <= f.to);

function rows() {
  const q = f.q.trim().toLowerCase();
  const src = f.tab === 'ret' ? all('returns') : all('sales').filter(s => s.type === f.tab);
  return src.filter(s => mine(s) && inRange(s.ts) && (!f.due || f.tab !== 'sale' || s.due > 0) && (!q || [s.no, s.saleNo, s.note, custName(s)].some(x => x?.toLowerCase().includes(q)))).sort((a, b) => b.ts - a.ts);
}
export function render(el) {
  set(el, html`<div class="page"><div class="head"><h1>${t('Sales')}</h1><button type="button" class="btn" data-act="salesCsv">${icon('download')}${t('Export')}</button></div>
    <div class="tabs">${[['sale', t('Invoices')], ['ret', t('Returns')], ['quote', t('Quotations')], ['draft', t('Drafts')], ['hold', t('On hold')]].map(([k, l]) => html`<button type="button" data-act="stab" data-id="${k}" aria-pressed="${k === f.tab}">${l}</button>`)}</div>
    <div class="filters"><input type="search" value="${f.q}" data-input="sf" data-k="q" placeholder="${t('Invoice number or customer')}" aria-label="${t('Invoice number or customer')}">
      <label>${t('From')}<input type="date" value="${f.from}" data-change="sf" data-k="from"></label><label>${t('To')}<input type="date" value="${f.to}" data-change="sf" data-k="to"></label>
      <label class="check"><input type="checkbox" ${raw(f.due ? 'checked' : '')} data-change="sf" data-k="due"><span>${t('Unpaid only')}</span></label></div><div id="slist"></div></div>`);
  list();
}
function list() {
  const r = rows(), n = 300;
  set($('#slist'), html`${table([[t('No.')], [t('Date')], [t('Customer')], [t('Cashier'), 'opt'], [t('Payment'), 'opt'], [t('Total'), 'r'], [t('Balance due'), 'r']],
    r.slice(0, n).map(s => html`<tr class="tap" data-act="sale" data-id="${s.id}"><td><button type="button" class="link">${s.no}</button>${s.lines.some(l => l.returned) ? html` <span class="tag">${t('Returned')}</span>` : ''}${s.convertedTo ? html` <span class="tag">${s.convertedTo}</span>` : ''}${statusTag(s)}</td><td>${when(s.ts)}</td><td dir="auto">${custName(s)}</td><td class="opt" dir="auto">${s.cashier}</td><td class="opt">${s.saleId ? methodName(s.method) : [...new Set(s.payments.map(p => methodName(p.method)))].join(', ')}</td><td class="r num">${fmt(s.total)}</td><td class="r num ${s.due ? 'bad' : ''}">${s.due ? fmt(s.due) : ''}</td></tr>`),
    f.q || f.from || f.to || f.due ? t('Nothing matches these filters.') : { sale: t('No sales yet.'), ret: t('No returns yet. Open an invoice to return items from it.'), quote: t('No quotations yet.'), draft: t('No drafts yet.'), hold: t('Nothing is on hold.') }[f.tab])}
    ${r.length ? html`<p class="count">${r.length > n ? t('Showing {a} of {b}. Search to find the rest.', { a: n, b: r.length }) : t('{n} in total', { n: r.length })}<b class="num">${fmt(r.reduce((a, s) => a + s.total, 0))}</b></p>` : ''}`);
}
actions.stab = el => { f.tab = el.dataset.id; $$('.tabs button').forEach(b => b.setAttribute('aria-pressed', b === el)); list(); };
inputs.sf = el => { f[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; list(); };
actions.salesCsv = () => saveFile(`fast-pos-${f.tab}-${dayKey(Date.now())}.csv`, toCsv([['No', 'Date', 'Customer', 'Cashier', 'Total excl. VAT', 'VAT', 'Total', 'Balance due'],
  ...rows().map(s => [s.no, new Date(s.ts).toISOString(), custName(s), s.cashier, plain(s.total - s.vat), plain(s.vat), plain(s.total), plain(s.due || 0)])]));

actions.sale = el => {
  const s = db.sales.get(el.dataset.id) || db.returns.get(el.dataset.id); if (!s) return;
  const left = s.type === 'sale' && s.lines.some(l => l.qty - (l.returned || 0) > 1e-9);
  showReceipt(s, { extra: s.saleId ? eActions(s) : s.type === 'sale' ? html`${eActions(s)}${s.due ? html`<button type="button" class="btn" data-act="collect" data-id="${s.id}">${icon('cash')}${t('Receive payment')}</button>` : ''}${can('refund') && left ? html`<button type="button" class="btn" data-act="ret" data-id="${s.id}">${icon('back')}${t('Return items')}</button>` : ''}`
    : html`<button type="button" class="btn stop" data-act="delDoc" data-id="${s.id}">${icon('trash')}${t('Delete')}</button>${s.convertedTo ? '' : html`<button type="button" class="btn" data-act="resume" data-id="${s.id}">${icon('play')}${t('Open in POS')}</button>`}` });
};
const eActions = s => (s.z && !['reported', 'cleared'].includes(s.z.status) ? html`<button type="button" class="btn" data-act="zsend" data-id="${s.id}">${icon('send')}${t('Send to ZATCA')}</button>` : '');
actions.delDoc = async el => {
  const s = db.sales.get(el.dataset.id); if (!s || s.type === 'sale') return;
  if (!await confirmBox(t('Delete {no}?', { no: s.no }), t('This cannot be undone.'), t('Delete'))) return;
  await commit({}, { sales: [s.id] }); closeAll(); document.dispatchEvent(new Event('fp:refresh'));
};

/* ---------- payment on an unpaid invoice, or on a customer's whole balance ---------- */
actions.collect = el => {
  if (!register()) return openRegister();
  const s = db.sales.get(el.dataset.id), c = el.dataset.cust;
  const due = c ? all('sales').filter(x => x.type === 'sale' && x.customerId === c).reduce((a, x) => a + x.due, 0) : s.due;
  modal(t('Receive payment'), html`<form data-form="collect"><input type="hidden" name="sale" value="${s?.id || ''}"><input type="hidden" name="cust" value="${c || ''}">
    <p>${c ? db.customers.get(c).name : s.no}: ${t('{x} is due', { x: fmt(due) })}</p>${field(t('Amount received'), 'amount', plain(due), { num: true, required: true, autofocus: true })}
    ${field(t('Payment method'), 'method', 'cash', { options: METHODS.map(m => [m, methodName(m)]) })}
    <div class="acts"><button class="btn go">${t('Save payment')}</button></div></form>`, { size: 'sm' });
};
forms.collect = async v => {
  const reg = register(); if (!reg) fail(t('Open a shift first.'));
  const open = (v.cust ? all('sales').filter(s => s.type === 'sale' && s.customerId === v.cust && s.due > 0).sort((a, b) => a.ts - b.ts) : [db.sales.get(v.sale)]);
  let left = amount(v.amount, t('Amount received'), { min: 1 });
  if (left > open.reduce((a, s) => a + s.due, 0)) fail(t('That is more than the balance due.'));
  const out = [];
  // Oldest invoice first.
  for (const s of open) { const a = Math.min(left, s.due); if (!a) break; out.push({ ...s, due: s.due - a, payments: [...s.payments, { method: v.method, amount: a, ts: Date.now(), registerId: reg.id }] }); left -= a; }
  await commit({ sales: out }); closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Payment saved'));
};

/* ---------- returns ---------- */
const returnable = q => all('sales').filter(s => s.type === 'sale' && s.lines.some(l => l.qty - (l.returned || 0) > 1e-9) && (!q || [s.no, custName(s)].some(x => x.toLowerCase().includes(q)))).sort((a, b) => b.ts - a.ts).slice(0, 30);
const returnList = q => { const l = returnable(q.trim().toLowerCase()); return l.length ? l.map(s => html`<button type="button" data-act="ret" data-id="${s.id}"><b>${s.no}</b><span dir="auto">${custName(s)}, ${when(s.ts)}</span><em class="num">${fmt(s.total)}</em></button>`) : html`<div class="empty">${q ? t('No invoice found.') : t('No sales yet.')}</div>`; };
actions.findRet = () => { need('refund'); modal(t('Sale return'), html`<input class="wide" type="search" data-input="retFind" placeholder="${t('Invoice number or customer')}" aria-label="${t('Invoice number or customer')}" autofocus><div class="pick" id="rets">${returnList('')}</div>`); };
inputs.retFind = el => set($('#rets'), returnList(el.value));
let rs;
const qtys = form => rs.lines.map((l, i) => { const v = form.elements[`q${i}`]?.value.trim(); return v ? parseNum(v) : 0; });
actions.ret = el => {
  need('refund'); rs = db.sales.get(el.dataset.id);
  modal(t('Return items'), html`<form data-form="ret">${table([[t('Product')], [t('Sold'), 'r'], [t('Return'), 'r']], rs.lines.map((l, i) => { const max = Math.round((l.qty - (l.returned || 0)) * 1000) / 1000; return html`<tr><td dir="auto">${l.name}</td><td class="r num">${fmtQty(max)}</td><td class="r">${max > 0 ? html`<span class="retq"><input class="num" name="q${i}" inputmode="decimal" value="" placeholder="0" data-input="rq" aria-label="${t('Return')} ${l.name}"><button type="button" class="btn sm" data-act="retAll" data-i="${i}" data-id="${max}">${t('All')}</button></span>` : ''}</td></tr>`; }))}
    ${check(t('Put items back in stock'), 'restock', true, t('Untick for damaged goods.'))}
    ${field(t('Reason'), 'reason', t('Returned goods'), { required: true, max: 100 })}${field(t('Refund by'), 'method', 'cash', { options: METHODS.map(m => [m, methodName(m)]) })}
    <div class="result" id="rsum" role="status"><span>${t('Refund total')}</span><b>0.00</b></div><div class="acts"><button class="btn stop">${t('Save return')}</button></div></form>`);
};
actions.retAll = el => { const i = el.closest('form').elements[`q${el.dataset.i}`]; i.value = el.dataset.id; inputs.rq(i); };
inputs.rq = el => {
  let r = null; try { r = refund(rs, qtys(el.form)); } catch { /* above the sold quantity: shown on save */ }
  const due = r ? Math.min(rs.due, r.total) : 0;
  set($('#rsum'), html`<span>${due ? t('{x} comes off the balance. Pay back', { x: fmt(due) }) : t('Refund total')}</span><b>${r ? fmt(r.total - due) : '—'}</b>`);
};
forms.ret = async (v, form) => {
  need('refund');
  const doc = await exclusive(async () => {
    const sale = db.sales.get(rs.id), q = qtys(form); let r;
    if (q.some(x => Number.isNaN(x) || x < 0)) fail(t('Enter a valid quantity.'));
    try { r = refund(sale, q); } catch { fail(t('You cannot return more than was sold.')); }
    if (!r.lines.length) fail(t('Enter the quantity to return.'));
    const off = Math.min(sale.due, r.total), paidOut = r.total - off, reg = register();
    if (paidOut && v.method === 'cash' && !reg) fail(t('Open a shift to refund cash.'));
    const { no, counters } = nextNo('ret'), stock = new Map();
    if (v.restock) r.lines.forEach(l => { const p = db.products.get(l.pid); if (p?.track) stock.set(p.id, { ...p, stock: Math.round(((stock.get(p.id) || p).stock + l.qty) * 1000) / 1000 }); });
    const e = signReturn({ id: uid(), no, saleId: sale.id, saleNo: sale.no, ts: Date.now(), till: till(), registerId: reg?.id || null, by: me().id, cashier: me().name, customerId: sale.customerId, reason: v.reason.trim(),
      lines: r.lines, total: r.total, vat: r.vat, cost: v.restock ? r.cost : 0, vatRate: sale.vatRate, vatNo: sale.vatNo, seller: sale.seller, method: v.method, paidOut }, sale);
    await commit({ returns: [e.doc], meta: [counters], products: [...stock.values()], ...e.puts,
      sales: [{ ...sale, due: sale.due - off, lines: sale.lines.map((l, i) => ({ ...l, returned: Math.round(((l.returned || 0) + q[i]) * 1000) / 1000 })) }] });
    return e.doc;
  });
  closeAll(); document.dispatchEvent(new Event('fp:refresh'));
  const out = doc.z?.std ? await sendNow(doc.id) : doc; if (!out.z?.std) sendNow();
  showReceipt(out); toast(t('Return saved'));
};
