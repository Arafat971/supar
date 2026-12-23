import { db, all, commit, uid, till } from './db.js';
import { fmt, plain, toMinor, drawer } from './core.js';
import { html, modal, icon, actions, forms, field, fail, toast, closeAll, inputs, $ } from './ui.js';
import { t } from './i18n.js';
import { register, me, cur, when, methodName, need } from './session.js';

const figures = r => drawer(r, { sales: all('sales'), returns: all('returns'), expenses: all('expenses'), purchases: all('purchases') });
export const amount = (v, label, { min = 0, empty } = {}) => {
  if (empty !== undefined && String(v ?? '').trim() === '') return empty;
  const m = toMinor(v);
  if (Number.isNaN(m) || m < min) fail(t('Enter a valid amount: {x}', { x: label }));
  return m;
};

export function openRegister() {
  modal(t('Open shift'), html`<form data-form="openReg"><p>${t('Count the cash in the drawer before the first sale. It is used to check the drawer when you close.')}</p>
    ${field(t('Cash in drawer'), 'opening', '0.00', { num: true, required: true, autofocus: true })}
    <div class="acts"><button class="btn go">${t('Open shift')}</button></div></form>`, { size: 'sm' });
}
forms.openReg = async ({ opening }) => {
  if (register()) return closeAll();
  await commit({ registers: [{ id: uid(), till: till(), openedAt: Date.now(), by: me().name, opening: amount(opening, t('Cash in drawer')) }] });
  closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Shift is open'));
};

export function regSummary(r) {
  const d = r.closedAt ? r.figures : figures(r);
  return html`<dl class="sum">
    <div><dt>${t('Opened')}</dt><dd>${when(r.openedAt)}, ${r.by}</dd></div>
    ${r.closedAt ? html`<div><dt>${t('Closed')}</dt><dd>${when(r.closedAt)}</dd></div>` : ''}
    <div><dt>${t('Sales')}</dt><dd>${d.count} / ${fmt(d.sold)}</dd></div>
    <hr><div><dt>${t('Opening cash')}</dt><dd>${fmt(r.opening)}</dd></div>
    ${Object.entries(d.by).map(([m, v]) => html`<div><dt>${methodName(m)}</dt><dd>${fmt(v)}</dd></div>`)}
    <div><dt>${t('Cash refunds')}</dt><dd>${d.refunds ? '−' : ''}${fmt(d.refunds)}</dd></div>
    <div><dt>${t('Cash expenses')}</dt><dd>${d.spent ? '−' : ''}${fmt(d.spent)}</dd></div>
    ${d.suppliers ? html`<div><dt>${t('Cash paid to suppliers')}</dt><dd>−${fmt(d.suppliers)}</dd></div>` : ''}
    <hr><div class="tot"><dt>${t('Cash expected in drawer')}</dt><dd>${cur()} ${fmt(d.expected)}</dd></div>
    ${r.closedAt ? html`<div><dt>${t('Cash counted')}</dt><dd>${fmt(r.counted)}</dd></div><div class="tot ${r.counted - d.expected ? 'bad' : ''}"><dt>${t('Difference')}</dt><dd>${fmt(r.counted - d.expected)}</dd></div>${r.note ? html`<p>${r.note}</p>` : ''}` : ''}
  </dl>`;
}
actions.register = () => {
  const r = register();
  if (!r) return openRegister();
  modal(t('Close shift'), html`${regSummary(r)}
    <form data-form="closeReg">${field(t('Cash counted'), 'counted', '', { num: true, required: true, attrs: 'data-input="count"' })}
    <p class="diff" role="status"></p>${field(t('Note'), 'note', '', { max: 200 })}
    <div class="acts"><button class="btn stop">${icon('lock')}${t('Close shift')}</button></div></form>`);
};
actions.shift = () => {
  const r = register();
  if (!r) return openRegister();
  modal(t('Shift details'), regSummary(r), { foot: html`<button type="button" class="btn" data-act="close">${t('Close')}</button>` });
};
inputs.count = el => {
  const m = toMinor(el.value), diff = m - figures(register()).expected, p = $('.diff', el.form);
  p.textContent = Number.isNaN(m) ? '' : diff === 0 ? t('Matches the expected cash') : diff > 0 ? t('{x} over', { x: fmt(diff) }) : t('{x} short', { x: fmt(-diff) });
  p.classList.toggle('bad', !Number.isNaN(m) && diff !== 0);
};
forms.closeReg = async ({ counted, note }) => {
  const r = register(); if (!r) return closeAll();
  const c = amount(counted, t('Cash counted'));
  await commit({ registers: [{ ...r, closedAt: Date.now(), closedBy: me().name, counted: c, note: note.trim(), figures: figures(r) }] });
  closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Shift closed'));
};

actions.expense = el => {
  need('expenses');
  const e = el?.dataset.id && db.expenses.get(el.dataset.id);
  modal(e ? t('Edit expense') : t('Add expense'), html`<form data-form="expense"><input type="hidden" name="id" value="${e?.id || ''}">
    ${field(t('Amount'), 'amount', e ? plain(e.amount) : '', { num: true, required: true, autofocus: true })}
    ${field(t('What for'), 'category', e?.category || '', { required: true, max: 60, list: [...new Set(['Rent', 'Electricity', 'Salary', 'Transport', ...all('expenses').map(x => x.category)])] })}
    ${field(t('Paid by'), 'method', e?.method || 'cash', { options: ['cash', 'card', 'bank'].map(m => [m, methodName(m)]), hint: t('Cash comes out of the open shift.') })}
    ${field(t('Note'), 'note', e?.note || '', { max: 200 })}
    <div class="acts"><button class="btn go">${t('Save')}</button></div></form>`, { size: 'sm' });
};
forms.expense = async (v, f) => {
  need('expenses');
  const old = db.expenses.get(v.id);
  if (old?.registerId && db.registers.get(old.registerId)?.closedAt) fail(t('This expense belongs to a closed shift and cannot be changed.'));
  await commit({ expenses: [{ id: old?.id || uid(), ts: old?.ts || Date.now(), by: old?.by || me().name, amount: amount(v.amount, t('Amount'), { min: 1 }),
    category: v.category.trim(), method: v.method, note: v.note.trim(), registerId: old ? old.registerId : register()?.id || null }] });
  f.closest('dialog').close(); closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Expense saved'));
};
