// The panel of the owner of FAST POS: every shop, its subscription, and the prices.
import { fmt, plain, parseNum, toMinor, dayKey } from './core.js';
import { html, icon, MARK, $, set, wire, actions, forms, inputs, modal, field, table, fail, toast, closeAll, confirmBox } from './ui.js';
import { t, lang, setLang } from './i18n.js';
import { langs } from './theme.js';
import { configured, session, rpc, ask, proof } from './api.js';
import { accountForm } from './cloud.js';

const DAY = 864e5, KEY = 'fp-admin';
let d = null, claimed = true, f = { q: '', st: '' };
const status = s => (s.blocked ? 'blocked' : s.ends < Date.now() ? 'ended' : s.ends - Date.now() < 7 * DAY ? 'soon' : s.plan === 'trial' ? 'trial' : 'paid');
const NAME = () => ({ paid: t('Active'), trial: t('Free trial'), soon: t('Ends within 7 days'), ended: t('Ended'), blocked: t('Blocked') });
const date = ms => (ms ? dayKey(ms) : '—');
const brand = () => html`<div class="brand">${MARK}<b>FAST POS</b>${langs()}</div>`;

async function load() { if (!claimed) { await ask(() => rpc('claim_admin')); claimed = true; } d = await ask(() => rpc('admin_overview')); sessionStorage.setItem(KEY, JSON.stringify(session)); draw(); }
function draw() {
  document.title = `${t('Shops')} | FAST POS`;
  if (!configured()) return set($('#app'), html`<div class="gate"><div class="gatebox">${brand()}<h1>${t('The online database is not connected yet')}</h1><p>${t('This panel starts to work once it is.')}</p></div></div>`);
  if (!d) return set($('#app'), html`<div class="gate"><div class="gatebox">${brand()}${claimed ? html`<h1>${t('FAST POS admin')}</h1>` : html`<h1>${t('Make the admin account')}</h1><p>${t('The first account made here owns FAST POS. Make it before you share this address.')}</p>`}${accountForm(load, !claimed)}</div></div>`);
  const by = k => d.shops.filter(s => status(s) === k).length;
  set($('#app'), html`<div class="work solo"><header class="top"><b class="shopn">FAST POS</b><span class="mut">${session.email}</span>${langs()}<button type="button" class="btn sm" data-act="admPrices">${icon('gear')}${t('Prices')}</button><button type="button" class="ibtn" data-act="admOut" aria-label="${t('Sign out')}" title="${t('Sign out')}">${icon('logout')}</button></header>
    <main id="main"><div class="page"><div class="head"><h1>${t('Shops')}</h1><button type="button" class="link" data-act="acPassword">${t('Change password')}</button><button type="button" class="btn" data-act="admLoad">${t('Refresh')}</button></div>
    <div class="stats">${Object.entries(NAME()).map(([k, l]) => html`<button type="button" class="stat" data-act="admSt" data-id="${k}" aria-pressed="${f.st === k}"><span>${l}</span><b>${by(k)}</b></button>`)}<div class="stat"><span>${t('Received in 30 days')}</span><b class="num">${fmt(d.paid_30)}</b></div><div class="stat"><span>${t('Database size')}</span><b class="num">${Math.round(d.bytes / 1048576)} MB</b></div></div>
    ${d.platform.month || d.platform.year ? '' : html`<p class="bad">${t('No prices yet. Shops are told to contact you.')} <button type="button" class="link" data-act="admPrices">${t('Set prices')}</button></p>`}
    <div class="filters"><input type="search" data-input="admQ" value="${f.q}" placeholder="${t('Search shop or email')}" aria-label="${t('Search shop or email')}"></div><div id="admList"></div></div></main></div>`);
  list();
}
function list() {
  const q = f.q.trim().toLowerCase(), l = d.shops.filter(s => (!f.st || status(s) === f.st) && (!q || `${s.name} ${s.email}`.toLowerCase().includes(q))), n = NAME();
  set($('#admList'), table([[t('Shop')], [t('Status')], [t('Subscription ends')], [t('Devices'), 'r opt'], [t('Sales in 30 days'), 'r opt'], [t('Last seen'), 'opt']], l.map(s => { const k = status(s); return html`<tr class="tap" data-act="admShop" data-id="${s.id}"><td><button type="button" class="link" dir="auto">${s.name}</button><br><small class="mut">${s.email}</small></td><td><span class="tag st-${k}">${n[k]}</span></td><td class="num">${date(s.ends)}</td><td class="r num opt">${s.tills}</td><td class="r num opt">${s.sales_30}</td><td class="num opt">${date(s.seen)}</td></tr>`; }), d.shops.length ? t('Nothing matches these filters.') : t('No shop has signed up yet.')));
}
inputs.admQ = el => { f.q = el.value; list(); };
actions.admSt = el => { f.st = f.st === el.dataset.id ? '' : el.dataset.id; draw(); };
actions.admLoad = load;
actions.admOut = () => { sessionStorage.removeItem(KEY); session.token = ''; d = null; draw(); };
const find = el => d.shops.find(s => s.id === el.dataset.id);
actions.admShop = el => {
  const s = find(el), p = d.platform;
  modal(s.name, html`<p>${s.email}<br><span class="mut">${t('Signed up on {x}', { x: date(s.created) })}, ${NAME()[status(s)]}, ${date(s.ends)}</span></p>
    <form data-form="admExtend"><h3>${t('Record a payment and extend')}</h3><input type="hidden" name="id" value="${s.id}"><div class="two">${field(t('Extend by'), 'months', 1, { options: [[1, t('One month')], [3, t('{n} months', { n: 3 })], [6, t('{n} months', { n: 6 })], [12, t('One year')]], attrs: 'data-change="admMonths"' })}${field(t('Amount received (SAR)'), 'paid', plain(p.month), { num: true, required: true })}</div>${field(t('Note'), 'memo', '', { max: 200, hint: t('For example the bank transfer number.') })}<div class="acts"><button class="btn go">${t('Extend')}</button></div></form>
    <form data-form="admEnd"><h3>${t('Correct the end date')}</h3><input type="hidden" name="id" value="${s.id}"><div class="two">${field(t('Subscription ends'), 'end', date(s.ends), { type: 'date', required: true })}<div class="acts"><button class="btn">${t('Save')}</button></div></div></form>
    <h3>${t('Payments')}</h3>${table([[t('Date')], [t('Extended by')], [t('Amount'), 'r'], [t('Until')], [t('Note')]], s.payments.map(x => html`<tr><td class="num">${date(x.at)}</td><td>${x.months === 1 ? t('One month') : x.months ? t('{n} months', { n: x.months }) : t('Date corrected')}</td><td class="r num">${x.months ? fmt(x.amount) : ''}</td><td class="num">${date(x.ends)}</td><td dir="auto">${x.months ? x.note : ''}</td></tr>`), t('No payments yet.'))}`,
  { foot: html`<button type="button" class="btn" data-act="admPw" data-id="${s.id}">${t('Give a new password')}</button><button type="button" class="btn ${s.blocked ? 'go' : 'stop'}" data-act="admBlock" data-id="${s.id}">${s.blocked ? t('Unblock') : t('Block this shop')}</button>` });
};
inputs.admMonths = el => { const n = Number(el.value), p = d.platform; $('[name=paid]', el.closest('form')).value = plain(n === 12 && p.year ? p.year : p.month * n); };
const money = v => { const m = toMinor(v); if (Number.isNaN(m) || m < 0 || m > 1e9) fail(t('Enter a valid amount.')); return m; };
const done = async msg => { closeAll(); await load(); toast(msg); };
forms.admExtend = async v => { await ask(() => rpc('admin_extend', { shop: v.id, add_months: Number(v.months), paid: money(v.paid), memo: v.memo })); await done(t('The subscription was extended')); };
// The chosen day still counts: it ends at midnight after it.
forms.admEnd = async v => { const e = new Date(`${v.end}T23:59:59`); if (Number.isNaN(+e)) fail(t('Choose a date.')); await ask(() => rpc('admin_shop', { shop: v.id, new_end: e.toISOString(), is_blocked: null })); await done(t('Saved')); };
actions.admBlock = async el => {
  const s = find(el); if (!s.blocked && !await confirmBox(t('Block {x}?', { x: s.name }), t('It can no longer sell or save online until you unblock it.'), t('Block this shop'))) return;
  await ask(() => rpc('admin_shop', { shop: s.id, new_end: null, is_blocked: !s.blocked })); await done(t('Saved'));
};
// Without letters and digits that look alike: it is read out or typed from a phone.
const makePassword = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789x'[x % 32]).join('');
actions.admPw = async el => {
  const s = find(el); if (!await confirmBox(t('Give {x} a new password?', { x: s.email }), t('The old password stops working. Linked tills keep selling.'), t('Give a new password'))) return;
  const p = makePassword(); await ask(async () => rpc('admin_password', { shop: s.id, proof: await proof(s.email, p) })); closeAll();
  modal(t('New password'), html`<p>${t('Send it to the owner of {x}. It is not shown again.', { x: s.name })}</p><p class="num"><b>${p}</b></p>`, { size: 'sm' });
};
actions.admPrices = () => { const p = d.platform; modal(t('Prices'), html`<form data-form="admPrices"><div class="two">${field(t('One month (SAR)'), 'month', plain(p.month), { num: true, required: true, autofocus: true })}${field(t('One year (SAR)'), 'year', plain(p.year), { num: true, required: true })}</div>${field(t('Free trial, days'), 'trial', p.trial, { num: true, required: true, hint: t('For new shops.') })}${field(t('WhatsApp number for payments'), 'contact', p.contact, { type: 'tel', max: 20, hint: t('With the country code, for example 966500000000. Shops see it when they renew.') })}<div class="acts"><button class="btn go">${t('Save')}</button></div></form>`, { size: 'sm' }); };
forms.admPrices = async v => {
  const n = parseNum(v.trial), c = v.contact.replace(/\D/g, ''); if (!Number.isInteger(n) || n < 0 || n > 365) fail(t('Enter a valid quantity.')); if (c && c.length < 10) fail(t('Check the mobile number.'));
  await ask(() => rpc('admin_platform', { month: money(v.month), year: money(v.year), trial: n, contact_to: c })); await done(t('Saved'));
};
actions.lang = el => { setLang(el.dataset.id); closeAll(); draw(); };

document.documentElement.lang = lang(); wire();
try { Object.assign(session, JSON.parse(sessionStorage.getItem(KEY)) || {}); } catch { /* start at the sign-in */ }
if (configured() && !session.token) try { claimed = !!(await rpc('platform_info')).claimed; } catch (e) { console.warn(e.message); }
draw();
if (session.token) load().catch(e => { session.token = ''; sessionStorage.removeItem(KEY); draw(); toast(e.message, 'bad'); });
