import { db, all } from './db.js';
import { fmt, fmtQty, dayKey } from './core.js';
import { html, icon, $, set, actions, inputs, modal, table } from './ui.js';
import { t, lang } from './i18n.js';
import { register, cur, methodName, pname, when, tax } from './session.js';
import { regSummary } from './register.js';

const neg = v => (v ? fmt(-v).replace('-', '−') : fmt(0));
const addDays = (n, from = Date.now()) => { const d = new Date(from); d.setDate(d.getDate() + n); return dayKey(d); };

/** Every figure for a date range. Sales count on the day sold, returns on the day returned. */
export function figures(from, to) {
  const on = ts => { const k = dayKey(ts); return k >= from && k <= to; };
  const sales = all('sales').filter(s => s.type === 'sale' && on(s.ts)), rets = all('returns').filter(r => on(r.ts)), exp = all('expenses').filter(e => on(e.ts));
  const add = (l, g) => l.reduce((a, x) => a + g(x), 0);
  const gross = add(sales, s => s.total), refunds = add(rets, r => r.total), vat = add(sales, s => s.vat) - add(rets, r => r.vat);
  const cost = add(sales, s => add(s.lines, l => Math.round(l.cost * l.qty))) - add(rets, r => r.cost), spent = add(exp, e => e.amount), lost = -add(all('counts').filter(c => on(c.ts)), c => c.value), vatIn = add(all('purchases').filter(p => on(p.ts)), p => p.vat || 0);
  const pays = {}, prods = new Map(), staff = new Map();
  all('sales').forEach(s => s.type === 'sale' && s.payments.forEach(p => { if (on(p.ts)) pays[p.method] = (pays[p.method] || 0) + p.amount; }));
  rets.forEach(r => { if (r.paidOut) pays[r.method] = (pays[r.method] || 0) - r.paidOut; });
  const prod = l => { if (!prods.has(l.pid)) prods.set(l.pid, { pid: l.pid, name: l.name, qty: 0, net: 0, cost: 0 }); return prods.get(l.pid); };
  sales.forEach(s => { s.lines.forEach(l => { const p = prod(l); p.qty += l.qty; p.net += l.total - l.vat; p.cost += Math.round(l.cost * l.qty); }); const k = staff.get(s.cashier) || { n: 0, total: 0 }; k.n++; k.total += s.total; staff.set(s.cashier, k); });
  rets.forEach(r => r.lines.forEach(l => { const p = prod(l), src = db.sales.get(r.saleId)?.lines[l.index]; p.qty -= l.qty; p.net -= l.total - l.vat; if (r.cost && src) p.cost -= Math.round(src.cost * l.qty); }));
  const net = gross - refunds - vat;
  return { count: sales.length, gross, refunds, vat, net, cost, profit: net - cost, spent, lost, vatIn, left: net - cost - spent - lost, pays, prods: [...prods.values()], staff: [...staff], credit: add(sales, s => s.due) };
}

export function dashboard(el) {
  const today = dayKey(Date.now()), d = figures(today, today), y = figures(addDays(-1), addDays(-1)), reg = register();
  const days = Array.from({ length: 14 }, (_, i) => addDays(i - 13)), by = Object.fromEntries(days.map(k => [k, 0]));
  all('sales').forEach(s => { const k = dayKey(s.ts); if (s.type === 'sale' && k in by) by[k] += s.total; });
  all('returns').forEach(r => { const k = dayKey(r.ts); if (k in by) by[k] -= r.total; });
  const top = Math.max(1, ...Object.values(by)), low = all('products').filter(p => p.track && !p.off && p.stock <= p.alert).sort((a, b) => a.stock - b.stock);
  const due = all('customers').map(c => ({ c, v: all('sales').reduce((a, s) => a + (s.type === 'sale' && s.customerId === c.id ? s.due : 0), 0) })).filter(x => x.v).sort((a, b) => b.v - a.v);
  const dd = k => new Date(`${k}T12:00`).toLocaleDateString(lang() === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : lang() === 'bn' ? 'bn-BD-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' });
  set(el, html`<div class="page dash"><div class="today"><div><h1>${t('Sales today')}</h1><p class="huge"><small>${cur()}</small> ${fmt(d.gross - d.refunds)}</p><p>${t('{n} invoices. Yesterday: {x}', { n: d.count, x: fmt(y.gross - y.refunds) })}</p></div>
      <dl class="sum"><div><dt>${t('Gross profit')}</dt><dd>${fmt(d.profit)}</dd></div>${tax().on || d.vat ? html`<div><dt>${t('VAT collected')}</dt><dd>${fmt(d.vat)}</dd></div>` : ''}<div><dt>${t('Expenses')}</dt><dd>${fmt(d.spent)}</dd></div><div><dt>${t('Sold on credit')}</dt><dd>${fmt(d.credit)}</dd></div><div><dt>${t('Shift')}</dt><dd>${reg ? t('Open') : t('Closed')} <button type="button" class="link" data-act="register">${reg ? t('Details') : t('Open shift')}</button></dd></div></dl></div>
    <h2>${t('Last 14 days')}</h2><div class="bars" role="img" aria-label="${days.map(k => `${dd(k)}: ${fmt(by[k])}`).join(', ')}">${days.map(k => html`<div class="${k === today ? 'now' : ''}"><b>${by[k] ? Math.round(by[k] / 100).toLocaleString('en-US') : ''}</b><i style="block-size:${Math.max(0, by[k] / top * 100).toFixed(1)}%"></i><span>${dd(k)}</span></div>`)}</div>
    <div class="cols"><section><h2>${t('Running low')}</h2>${low.length ? html`${table([[t('Product')], [t('Stock'), 'r']], low.slice(0, 8).map(p => html`<tr><td dir="auto">${pname(p)}</td><td class="r num bad">${fmtQty(p.stock)}</td></tr>`))}<a class="link" href="#/products/low">${t('See all {n}', { n: low.length })}</a>` : html`<p class="mut">${t('All products are above their warning level.')}</p>`}</section>
      <section><h2>${t('Owed to you')}</h2>${due.length ? html`${table([[t('Customer')], [t('Balance due'), 'r']], due.slice(0, 8).map(x => html`<tr class="tap" data-act="custView" data-id="${x.c.id}"><td><button type="button" class="link" dir="auto">${x.c.name}</button></td><td class="r num">${fmt(x.v)}</td></tr>`))}<a class="link" href="#/customers">${t('All customers')}</a>` : html`<p class="mut">${t('Nobody owes you money.')}</p>`}</section></div></div>`);
}

const R = { p: '7', from: addDays(-6), to: addDays(0) };
const presets = () => [['0', t('Today'), 0], ['7', t('7 days'), -6], ['30', t('30 days'), -29], ['m', t('This month')], ['lm', t('Last month')]];
export function reports(el) {
  const d = figures(R.from, R.to), l = (label, v, c = '') => html`<div class="${c}"><dt>${label}</dt><dd>${v}</dd></div>`;
  const regs = all('registers').filter(r => dayKey(r.openedAt) <= R.to && (!r.closedAt || dayKey(r.closedAt) >= R.from)).sort((a, b) => b.openedAt - a.openedAt);
  set(el, html`<div class="page"><div class="head"><h1>${t('Reports')}</h1><button type="button" class="btn" data-act="printPage">${icon('print')}${t('Print')}</button></div>
    <div class="filters"><div class="chips">${presets().map(([k, n]) => html`<button type="button" data-act="range" data-id="${k}" aria-pressed="${k === R.p}">${n}</button>`)}</div>
      <label>${t('From')}<input type="date" value="${R.from}" max="${R.to}" data-change="rng" data-k="from"></label><label>${t('To')}<input type="date" value="${R.to}" min="${R.from}" data-change="rng" data-k="to"></label></div>
    <div class="cols"><section><h2>${t('Profit')}</h2><dl class="sum">${l(t('Sales, {n} invoices', { n: d.count }), fmt(d.gross))}${l(t('Returns'), neg(d.refunds))}${l(t('VAT'), neg(d.vat))}<hr>${l(t('Net sales without VAT'), fmt(d.net))}${l(t('Cost of goods'), neg(d.cost))}${l(t('Gross profit'), fmt(d.profit), 'tot')}${l(t('Expenses'), neg(d.spent))}${d.lost ? l(d.lost > 0 ? t('Damaged, lost or missing goods') : t('Extra stock found'), neg(d.lost)) : ''}<hr>${l(t('Net profit'), `${cur()} ${fmt(d.left)}`, `tot ${d.left < 0 ? 'bad' : ''}`)}</dl>${tax().on || d.vat ? html`<h2>${t('VAT')}</h2><dl class="sum">${l(t('VAT on sales'), fmt(d.vat))}${l(t('VAT on purchases'), neg(d.vatIn))}<hr>${l(t('Difference'), fmt(d.vat - d.vatIn), 'tot')}</dl><p class="mut">${t('For your own check. The VAT return itself is made with your accountant.')}</p>` : ''}</section>
      <section><h2>${t('Money received')}</h2>${Object.keys(d.pays).length ? html`<dl class="sum">${Object.entries(d.pays).map(([m, v]) => l(methodName(m), fmt(v)))}<hr>${l(t('Total'), fmt(Object.values(d.pays).reduce((a, b) => a + b, 0)), 'tot')}</dl>` : html`<p class="mut">${t('No payments in these dates.')}</p>`}
        <h2>${t('By cashier')}</h2>${table([[t('Cashier')], [t('Invoices'), 'r'], [t('Total'), 'r']], d.staff.map(([n, v]) => html`<tr><td dir="auto">${n}</td><td class="r num">${v.n}</td><td class="r num">${fmt(v.total)}</td></tr>`), t('No sales in these dates.'))}</section></div>
    <h2>${t('Products sold')}</h2>${table([[t('Product')], [t('Quantity'), 'r'], [t('Net sales'), 'r'], [t('Profit'), 'r'], [t('Margin'), 'r opt']], d.prods.filter(p => p.qty || p.net).sort((a, b) => b.net - a.net).slice(0, 50).map(p => html`<tr><td dir="auto">${db.products.has(p.pid) ? pname(db.products.get(p.pid)) : p.name}</td><td class="r num">${fmtQty(p.qty)}</td><td class="r num">${fmt(p.net)}</td><td class="r num ${p.net < p.cost ? 'bad' : ''}">${fmt(p.net - p.cost)}</td><td class="r num opt">${p.net > 0 ? `${Math.round((p.net - p.cost) / p.net * 100)}%` : ''}</td></tr>`), t('No sales in these dates.'))}
    <h2>${t('Shifts')}</h2>${table([[t('Opened')], [t('By')], [t('Closed')], [t('Difference'), 'r']], regs.map(r => html`<tr class="tap" data-act="regView" data-id="${r.id}"><td><button type="button" class="link">${when(r.openedAt)}</button></td><td dir="auto">${r.by}</td><td>${r.closedAt ? when(r.closedAt) : t('Still open')}</td><td class="r num ${r.closedAt && r.counted !== r.figures.expected ? 'bad' : ''}">${r.closedAt ? fmt(r.counted - r.figures.expected) : ''}</td></tr>`), t('No shifts in these dates.'))}</div>`);
}
actions.range = el => {
  const k = el.dataset.id, n = new Date(); R.p = k; R.to = addDays(0);
  if (k === 'm') R.from = dayKey(new Date(n.getFullYear(), n.getMonth(), 1));
  else if (k === 'lm') { R.from = dayKey(new Date(n.getFullYear(), n.getMonth() - 1, 1)); R.to = dayKey(new Date(n.getFullYear(), n.getMonth(), 0)); }
  else R.from = addDays(presets().find(p => p[0] === k)[2]);
  reports($('#main'));
};
inputs.rng = el => { if (!el.value) return; R[el.dataset.k] = el.value; R.p = ''; if (R.from > R.to) R[el.dataset.k === 'from' ? 'to' : 'from'] = el.value; reports($('#main')); };
actions.regView = el => modal(t('Shift details'), regSummary(db.registers.get(el.dataset.id)));
actions.printPage = () => { $('#print').innerHTML = ''; $('#print').className = ''; $('#page-size')?.remove(); window.print(); };
