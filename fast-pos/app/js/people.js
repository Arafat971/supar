// Customers and expenses.
import { db, all } from './db.js';
import { fmt, dayKey } from './core.js';
import { html, icon, $, set, actions, inputs, modal, table } from './ui.js';
import { t } from './i18n.js';
import { customerDue, when, methodName } from './session.js';
import { customerForm } from './pos.js';

let q = '';
export function customers(el) {
  set(el, html`<div class="page"><div class="head"><h1>${t('Customers')}</h1><button type="button" class="btn go" data-act="cust">${icon('plus')}${t('Add customer')}</button></div>
    <div class="filters"><input type="search" value="${q}" data-input="cf" placeholder="${t('Name or mobile')}" aria-label="${t('Name or mobile')}"></div><div id="clist"></div></div>`);
  clist();
}
function clist() {
  const s = q.trim().toLowerCase(), spent = new Map();
  all('sales').forEach(x => { if (x.type === 'sale' && x.customerId) spent.set(x.customerId, (spent.get(x.customerId) || 0) + x.total); });
  const l = all('customers').filter(c => !s || c.name.toLowerCase().includes(s) || c.phone.includes(s)).map(c => ({ ...c, due: customerDue(c.id) })).sort((a, b) => b.due - a.due || a.name.localeCompare(b.name));
  set($('#clist'), html`${table([[t('Name')], [t('Mobile number')], [t('Bought'), 'r opt'], [t('Balance due'), 'r']], l.map(c => html`<tr class="tap" data-act="custView" data-id="${c.id}"><td><button type="button" class="link" dir="auto">${c.name}</button></td><td class="num">${c.phone}</td><td class="r num opt">${fmt(spent.get(c.id) || 0)}</td><td class="r num ${c.due ? 'bad' : ''}">${c.due ? fmt(c.due) : ''}</td></tr>`), s ? t('No customer found.') : t('No customers yet. Add the people who buy on credit.'))}
    ${l.length ? html`<p class="count"><span>${t('{n} in total', { n: l.length })}</span><span>${t('Total owed to you')} <b class="num">${fmt(l.reduce((a, c) => a + c.due, 0))}</b></span></p>` : ''}`);
}
inputs.cf = el => { q = el.value; clist(); };
const back = () => { if ($('#clist')) clist(); };
actions.cust = el => customerForm(db.customers.get(el.dataset.id), () => { $('dialog[open]')?.close(); back(); });
actions.custView = el => {
  const c = db.customers.get(el.dataset.id), due = customerDue(c.id), s = all('sales').filter(x => x.type === 'sale' && x.customerId === c.id).sort((a, b) => b.ts - a.ts).slice(0, 50);
  modal(c.name, html`<p dir="auto">${[c.phone, c.address, c.vatNo && `VAT ${c.vatNo}`].filter(Boolean).join(', ')}</p>${due ? html`<div class="result warn"><span>${t('Balance due')}</span><b>${fmt(due)}</b></div>` : ''}
    ${table([[t('No.')], [t('Date')], [t('Total'), 'r'], [t('Balance due'), 'r']], s.map(x => html`<tr class="tap" data-act="sale" data-id="${x.id}"><td><button type="button" class="link">${x.no}</button></td><td>${when(x.ts)}</td><td class="r num">${fmt(x.total)}</td><td class="r num ${x.due ? 'bad' : ''}">${x.due ? fmt(x.due) : ''}</td></tr>`), t('No sales yet.'))}`,
  { foot: html`<button type="button" class="btn" data-act="cust" data-id="${c.id}">${icon('edit')}${t('Edit')}</button>${due ? html`<button type="button" class="btn go" data-act="collect" data-cust="${c.id}">${icon('cash')}${t('Receive payment')}</button>` : ''}` });
};

export function expenses(el) {
  const l = all('expenses').sort((a, b) => b.ts - a.ts), month = dayKey(Date.now()).slice(0, 7);
  set(el, html`<div class="page"><div class="head"><h1>${t('Expenses')}</h1><button type="button" class="btn go" data-act="expense">${icon('plus')}${t('Add expense')}</button></div>
    ${table([[t('Date')], [t('What for')], [t('Paid by')], [t('Note'), 'opt'], [t('Added by'), 'opt'], [t('Amount'), 'r']], l.map(e => html`<tr class="tap" data-act="expense" data-id="${e.id}"><td>${when(e.ts)}</td><td><button type="button" class="link" dir="auto">${e.category}</button></td><td>${methodName(e.method)}</td><td class="opt" dir="auto">${e.note}</td><td class="opt" dir="auto">${e.by}</td><td class="r num">${fmt(e.amount)}</td></tr>`), t('No expenses yet.'))}
    ${l.length ? html`<p class="count"><span>${t('This month')}</span><b class="num">${fmt(l.filter(e => dayKey(e.ts).startsWith(month)).reduce((a, e) => a + e.amount, 0))}</b></p>` : ''}</div>`);
}
