// Offers that apply by themselves, and coupon codes.
import { db, all, commit, uid } from './db.js';
import { fmt, fmtQty, plain, parseNum, dayKey, offerLive } from './core.js';
import { html, icon, $, set, actions, forms, inputs, modal, field, check, fail, toast, table, closeAll, confirmBox } from './ui.js';
import { t } from './i18n.js';
import { needAdmin, pname, cur, grouped } from './session.js';
import { amount } from './register.js';

const deal = o => (o.kind === 'pct' ? t('{n}% off', { n: o.value }) : o.kind === 'amt' ? t('{x} off', { x: `${cur()} ${fmt(o.value)}` }) : t('Buy {a}, get {b} free', { a: o.buy, b: o.free }));
const target = o => (o.scope === 'all' ? (o.kind === 'bxgy' ? t('Every product') : t('The whole bill')) : o.scope === 'category' ? o.target : products().find(p => p.id === o.target)?.name || '?');
const products = () => grouped(all('products').filter(p => !p.off)).map(g => (g.gid ? { id: g.gid, name: g.name } : { id: g.rows[0].id, name: pname(g.rows[0]) })).sort((a, b) => a.name.localeCompare(b.name));
export function offers(el) {
  const today = dayKey(Date.now()), l = all('offers').sort((a, b) => b.createdAt - a.createdAt);
  const state = o => (!o.on ? t('Off') : o.to && today > o.to ? t('Ended') : o.from && today < o.from ? t('Not started') : o.limit && o.used >= o.limit ? t('Used up') : t('Running'));
  set(el, html`<div class="page"><div class="head"><h1>${t('Offers')}</h1><button type="button" class="btn go" data-act="offer">${icon('plus')}${t('Add offer')}</button></div>
    ${table([[t('Name')], [t('Offer')], [t('On'), 'opt'], [t('Coupon code')], [t('Used'), 'r opt'], [t('Status')]], l.map(o => html`<tr class="tap ${offerLive({ ...o, code: '' }, today) ? '' : 'dim'}" data-act="offer" data-id="${o.id}"><td><button type="button" class="link" dir="auto">${o.name}</button></td><td>${deal(o)}${o.min ? html`<small>${t('From {x}', { x: fmt(o.min) })}</small>` : ''}</td><td class="opt" dir="auto">${target(o)}</td><td class="num">${o.code}</td><td class="r num opt">${fmtQty(o.used || 0)}${o.limit ? ` / ${o.limit}` : ''}</td><td>${state(o)}</td></tr>`), t('No offers yet. An offer without a code applies by itself at the till; one with a code needs the coupon.'))}
    ${l.length ? html`<p class="mut">${t('Each product gets its best offer, and the bill gets its best offer. A discount typed by the cashier replaces the offer on that product.')}</p>` : ''}</div>`);
}
actions.offer = el => {
  needAdmin(); const o = db.offers.get(el.dataset.id) || { kind: 'pct', scope: 'all', on: true };
  const cats = [...new Set(all('products').map(p => p.category).filter(Boolean))].sort(), ps = products();
  modal(o.id ? t('Edit offer') : t('Add offer'), html`<form data-form="offer"><input type="hidden" name="id" value="${o.id || ''}">${field(t('Name'), 'name', o.name || '', { required: true, max: 40, autofocus: !o.id, hint: t('Printed on the receipt.') })}
    <div class="two">${field(t('Offer'), 'kind', o.kind, { attrs: 'data-change="ofk"', options: [['pct', t('Percent off')], ['amt', t('Amount off')], ['bxgy', t('Buy some, get some free')]] })}
      <div data-for="pct amt">${field(t('How much'), 'value', o.value ? (o.kind === 'pct' ? o.value : plain(o.value)) : '', { num: true })}</div></div>
    <div class="two" data-for="bxgy">${field(t('Customer buys'), 'buy', o.buy || 2, { num: true })}${field(t('Gets free'), 'free', o.free || 1, { num: true, hint: t('Of the same product.') })}</div>
    <div class="two">${field(t('On'), 'scope', o.scope, { attrs: 'data-change="ofk"', options: [['all', t('Everything')], ['category', t('One category')], ['product', t('One product')]] })}
      <div data-for="category">${field(t('Category'), 'cat', o.scope === 'category' ? o.target : '', { options: cats.map(c => [c, c]) })}</div><div data-for="product">${field(t('Product'), 'prod', o.scope === 'product' ? o.target : '', { options: ps.map(p => [p.id, p.name]) })}</div>
      <div data-for="bill">${field(t('Only for bills from'), 'min', o.min ? plain(o.min) : '', { num: true })}</div></div>
    <div class="two">${field(t('First day'), 'from', o.from || '', { type: 'date' })}${field(t('Last day'), 'to', o.to || '', { type: 'date' })}</div>
    <div class="two">${field(t('Coupon code'), 'code', o.code || '', { max: 20, attrs: 'autocapitalize="characters" spellcheck="false"', hint: t('Leave empty to apply the offer without a code.') })}${field(t('How many times it can be used'), 'limit', o.limit || '', { num: true, hint: t('Leave empty for no limit.') })}</div>
    ${check(t('This offer is on'), 'on', o.on)}
    <div class="acts">${o.id ? html`<button type="button" class="btn stop" data-act="delOffer" data-id="${o.id}">${t('Delete')}</button>` : ''}<button class="btn go">${t('Save')}</button></div></form>`);
  inputs.ofk($('[name=kind]', $('[data-form=offer]')));
};
inputs.ofk = el => { const f = el.form, k = f.elements.kind.value, s = f.elements.scope.value, on = new Set([k, s, s === 'all' && k !== 'bxgy' ? 'bill' : '']); f.querySelectorAll('[data-for]').forEach(d => { d.hidden = !d.dataset.for.split(' ').some(x => on.has(x)); }); };
const whole = (v, label, min = 1) => { const n = parseNum(v); if (!Number.isInteger(n) || n < min) fail(t('Enter a valid number: {x}', { x: label })); return n; };
forms.offer = async v => {
  needAdmin(); const old = db.offers.get(v.id), code = v.code.trim().toUpperCase().replace(/\s+/g, '');
  if (!v.name.trim()) fail(t('Enter a name.'));
  const o = { ...old, id: old?.id || uid(), createdAt: old?.createdAt || Date.now(), used: old?.used || 0, name: v.name.trim(), kind: v.kind, scope: v.scope, on: !!v.on, code, from: v.from, to: v.to,
    value: 0, buy: 0, free: 0, min: 0, limit: v.limit.trim() ? whole(v.limit, t('How many times it can be used')) : 0, target: v.scope === 'category' ? v.cat : v.scope === 'product' ? v.prod : '' };
  if (v.kind === 'pct') { o.value = parseNum(v.value); if (!(o.value > 0 && o.value <= 100)) fail(t('Enter a valid discount.')); }
  else if (v.kind === 'amt') o.value = amount(v.value, t('How much'), { min: 1 });
  else { o.buy = whole(v.buy, t('Customer buys')); o.free = whole(v.free, t('Gets free')); }
  if (v.scope === 'all' && v.kind !== 'bxgy') o.min = amount(v.min, t('Only for bills from'), { empty: 0 });
  if (v.scope !== 'all' && !o.target) fail(t('Choose what the offer is on.'));
  if (v.from && v.to && v.from > v.to) fail(t('The last day is before the first day.'));
  if (code && all('offers').some(x => x.id !== o.id && x.code === code)) fail(t('Another offer already uses this code.'));
  await commit({ offers: [o] }); closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Offer saved'));
};
actions.delOffer = async el => {
  needAdmin(); if (!await confirmBox(t('Delete this offer?'), t('Past sales keep their discount.'), t('Delete'))) return;
  await commit({}, { offers: [el.dataset.id] }); closeAll(); document.dispatchEvent(new Event('fp:refresh'));
};
