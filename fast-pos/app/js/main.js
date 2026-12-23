import { open, db, all, commit, shop, uid, onRemoteChange } from './db.js';
import { html, icon, $, $$, set, actions, forms, field, check, fail, wire, closeAll } from './ui.js';
import { t, lang, setLang, LANGS } from './i18n.js';
import { me, signIn, signOut, isAdmin, pinHash } from './session.js';
import { readShop, makeStaff, settings } from './settings.js';
import { demo } from './demo.js';
import * as pos from './pos.js';
import * as sales from './sales.js';
import * as stock from './stock.js';
import * as people from './people.js';
import * as rep from './reports.js';

const ROUTES = {
  pos: ['cart', 'POS', pos.render], home: ['grid', 'Dashboard', rep.dashboard, 1], sales: ['receipt', 'Sales', sales.render], products: ['box', 'Products', stock.products, 1],
  purchases: ['truck', 'Purchases', stock.purchases, 1], customers: ['users', 'Customers', people.customers], expenses: ['wallet', 'Expenses', people.expenses, 1], reports: ['chart', 'Reports', rep.reports, 1], settings: ['gear', 'Settings', settings, 1],
};
const LOGO = html`<svg class="mark" viewBox="0 0 40 32" aria-hidden="true"><path d="M8 0h5L7 32H2zM17 0h9l-6 32h-9zM30 0h3l-6 32h-3zM36 0h3l-6 32h-3z"/></svg>`;
const langs = () => html`<div class="langs" role="group" aria-label="Language">${LANGS.map(([k, n]) => html`<button type="button" data-act="lang" data-id="${k}" lang="${k}" aria-pressed="${k === lang()}">${n}</button>`)}</div>`;
actions.lang = el => { setLang(el.dataset.id); draw(); };

/* ---------- first run ---------- */
function setup(el) {
  set(el, html`<div class="gate"><div class="gatebox wide"><div class="brand">${LOGO}<b>FAST POS</b>${langs()}</div>
    <h1>${t('Set up your shop')}</h1>
    <div class="try"><div><b>${t('Just looking?')}</b><p>${t('Start with sample products and two weeks of sales. You can erase it later in Settings.')}</p></div><button type="button" class="btn go lg" data-act="demo">${t('Try the demo shop')}</button></div>
    <form data-form="setup">${field(t('Shop name'), 'name', '', { required: true, max: 80 })}${field(t('Arabic name'), 'nameAr', '', { max: 80, attrs: 'dir="rtl" lang="ar"' })}
      ${check(t('This shop is registered for VAT'), 'vatOn', false)}${field(t('VAT number'), 'vatNo', '', { max: 15, attrs: 'inputmode="numeric"', hint: t('Only if you are registered: 15 digits, starting and ending with 3.') })}
      <div class="two">${field(t('Your name'), 'admin', '', { required: true, max: 40 })}${field(t('PIN'), 'pin', '', { type: 'password', required: true, attrs: 'inputmode="numeric" minlength="4" maxlength="8"', hint: t('4 to 8 digits. You need it to sign in.') })}</div>
      <div class="acts"><button class="btn go">${t('Create shop')}</button></div></form></div></div>`);
}
const BASE = { id: 'shop', logo: '', address: '', phone: '', currency: 'SAR', vatOn: false, vatNo: '', vatRate: 15, vatInclusive: true, paper: '80', footer: 'Thank you, come again / شكراً لزيارتكم', autoPrint: false, oversell: false, cashierDiscount: true };
async function start(rows, staff) {
  await commit(rows); navigator.storage?.persist?.(); signIn(staff.id); location.hash = '#/pos'; draw();
}
forms.setup = async v => {
  const s = readShop(v, BASE), u = await makeStaff({ name: v.admin, role: 'admin', pin: v.pin });
  await start({ meta: [s], staff: [u] }, u);
};
actions.demo = async el => {
  el.disabled = true;
  try {
    const u = await makeStaff({ name: 'Admin', role: 'admin', pin: '1234' }), c = await makeStaff({ name: 'Cashier', role: 'cashier', pin: '1111' }), old = uid();
    const d = demo(u, old), first = d.sales[0].ts;
    const by = {}; d.sales.forEach(s => s.payments.forEach(p => { by[p.method] = (by[p.method] || 0) + p.amount; }));
    const expected = 20000 + (by.cash || 0);
    await start({ meta: [{ ...BASE, name: 'FAST Demo Shop', nameAr: 'متجر فاست التجريبي', demo: true }, { id: 'counters', sale: d.counter }], staff: [u, c], products: d.products, customers: d.customers, sales: d.sales,
      registers: [{ id: old, openedAt: first - 6e5, by: 'Admin', opening: 20000, closedAt: Date.now() - 6e4, closedBy: 'Admin', counted: expected, note: '', figures: { by, refunds: 0, spent: 0, count: d.sales.length, sold: d.sales.reduce((a, s) => a + s.total, 0), expected } },
        { id: uid(), openedAt: Date.now(), by: 'Admin', opening: 20000 }] }, u);
  } finally { el.disabled = false; }
};

/* ---------- sign in ---------- */
let who = '', tries = 0, until = 0;
function login(el) {
  const l = all('staff'); if (!db.staff.has(who)) who = l[0].id;
  set(el, html`<div class="gate"><div class="gatebox"><div class="brand">${LOGO}<b>FAST POS</b>${langs()}</div><h1 dir="auto">${shop().name}</h1>
    <form data-form="login"><div class="chips">${l.map(u => html`<button type="button" data-act="who" data-id="${u.id}" aria-pressed="${u.id === who}" dir="auto">${u.name}</button>`)}</div>
    ${field(t('PIN'), 'pin', '', { type: 'password', required: true, autofocus: true, attrs: 'inputmode="numeric" maxlength="8"', cls: 'pinf', hint: shop().demo ? t('Demo PINs: Admin 1234, Cashier 1111') : '' })}
    <div class="pad" dir="ltr">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? html`<span></span>` : html`<button type="button" data-act="pk" data-id="${k}" aria-label="${k === '⌫' ? t('Delete') : k}">${k}</button>`)}</div>
    <div class="acts"><button class="btn go lg">${t('Sign in')}</button></div></form></div></div>`);
  if (matchMedia('(pointer:fine)').matches) $('[name=pin]').focus();
}
actions.who = el => { who = el.dataset.id; $$('.gate .chips button').forEach(b => b.setAttribute('aria-pressed', b === el)); };
actions.pk = el => { const i = $('[name=pin]'); i.value = el.dataset.id === '⌫' ? i.value.slice(0, -1) : (i.value + el.dataset.id).slice(0, 8); };
forms.login = async ({ pin }, f) => {
  if (Date.now() < until) fail(t('Too many wrong PINs. Wait 30 seconds.'));
  const u = db.staff.get(who);
  if (await pinHash(pin, u.salt) !== u.pin) { f.elements.pin.value = ''; if (++tries >= 5) { tries = 0; until = Date.now() + 3e4; } fail(t('Wrong PIN. Try again.')); }
  tries = 0; signIn(u.id); location.hash = '#/pos'; draw();
};
actions.logout = () => { signOut(); closeAll(); draw(); };

/* ---------- shell ---------- */
function draw() {
  const app = $('#app'); document.title = shop() ? `${shop().name} | FAST POS` : 'FAST POS';
  if (!shop()) return setup(app);
  if (!me()) return login(app);
  set(app, html`<nav class="rail" aria-label="${t('Menu')}"><div class="brand">${LOGO}<b>FAST POS</b></div>
      ${Object.entries(ROUTES).filter(([, r]) => !r[3] || isAdmin()).map(([k, r]) => html`<a href="#/${k}" data-k="${k}">${icon(r[0])}<span>${t(r[1])}</span></a>`)}
      <button type="button" class="out" data-act="logout">${icon('lock')}<span>${t('Lock')}</span></button></nav>
    <div class="work"><header class="top"><button type="button" class="ibtn burger" data-act="menu" aria-label="${t('Menu')}">${icon('menu')}</button><b class="shopn" dir="auto">${shop().name}</b><span class="mut" dir="auto">${me().name}</span><time id="clock"></time>${langs()}</header><main id="main" tabindex="-1"></main></div><div class="veil" data-act="menu"></div>`);
  route();
}
actions.menu = () => document.body.classList.toggle('nav');
function route() {
  if (!shop() || !me()) return;
  const [, k = 'pos', arg] = location.hash.split('/'), r = ROUTES[k] && (!ROUTES[k][3] || isAdmin()) ? ROUTES[k] : ROUTES.pos, key = Object.keys(ROUTES).find(x => ROUTES[x] === r);
  if (location.hash.split('/')[1] !== key) { history.replaceState(null, '', `#/${key}`); }
  document.body.classList.remove('nav'); document.body.dataset.route = key;
  $$('.rail a').forEach(a => (a.dataset.k === key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  r[2]($('#main'), arg); tick();
}
const tick = () => { const c = $('#clock'); if (c) c.textContent = new Date().toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); };

(async () => {
  document.documentElement.lang = lang();
  wire();
  try {
    if (!crypto.subtle) throw new Error('insecure');
    await open();
  } catch (e) {
    console.error(e);
    set($('#app'), html`<div class="gate"><div class="gatebox"><h1>${t('FAST POS cannot start here')}</h1><p>${t('It needs a secure address (https) and a browser that allows saving data. Private windows may block this.')}</p></div></div>`);
    return;
  }
  addEventListener('hashchange', () => { closeAll(); route(); });
  document.addEventListener('keydown', pos.onKey);
  document.addEventListener('fp:refresh', route);
  onRemoteChange(() => { if (!shop() || !me() || !$('#main')) draw(); else if (!$('dialog[open]') && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) route(); });
  setInterval(tick, 15000);
  draw();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
