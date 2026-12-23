// The online shop: linking this device to it, keeping both in step, and the subscription.
import { db, all, commit, shop, uid, exclusive, queueAll, applyRemote, acknowledge, onCommit, changed, linked, readDoc, replaceAll } from './db.js';
import { merge3 } from './merge.js';
import { fmt, dayKey } from './core.js';
import { html, icon, $, $$, set, actions, forms, modal, field, fail, toast, table, closeAll, confirmBox } from './ui.js';
import { t } from './i18n.js';
import { needAdmin, isAdmin, when, signOut } from './session.js';
import { configured, session, rpc, ask, signInEmail, signUp, forgot, newPassword, ServerError } from './api.js';

const DAY = 864e5;
const me = () => db.device.get('cloud');
const refresh = () => document.dispatchEvent(new Event('fp:refresh'));
const tell = () => document.dispatchEvent(new Event('fp:notice'));

/* ---------- keeping in step ---------- */
const pick = r => ({ ends: r.ends, blocked: r.blocked, plan: r.plan, now: r.now });
const bare = { auth: false };
let running = null, timer = 0, bad = '', wait = 0;
async function round() {
  let news = 0;
  for (let turn = 0; turn < 60 && linked(); turn++) {
    let c = me(), r;
    do {
      r = await rpc('till_pull', { till_key: c.key, since: c.seq }, bare);
      c = { ...me(), ...pick(r), seq: r.seq, synced: Date.now(), state: '' }; news += r.rows.length;
      if (r.rows.length) await exclusive(() => applyRemote(r.rows, merge3, c)); else await commit({ device: [c] });
    } while (r.more);
    if (r.blocked) break;
    // At most 200 rows or about 1.5 MB at a time.
    const out = []; let size = 0;
    for (const o of all('outbox').slice(0, 200)) {
      const i = o.id.indexOf('/'), store = o.id.slice(0, i), id = o.id.slice(i + 1), data = (db[store] ? db[store].get(id) : await readDoc(id)) || null;
      size += JSON.stringify(data).length; if (out.length && size > 15e5) break;
      out.push({ id: o.id, mark: o.mark, data, row: { store, id, data } });
    }
    if (!out.length) break;
    const p = await rpc('till_push', { till_key: c.key, since: c.seq, changes: out.map(x => x.row) }, bare);
    if (p.refused) { await commit({ device: [{ ...me(), ...pick(p) }] }); break; }
    if (!p.retry) await acknowledge(out, { ...me(), ...pick(p), seq: p.seq });
  }
  if (news) changed();
}
/** Sends and fetches everything. Only one tab does it at a time. */
export function sync() {
  if (!linked()) return Promise.resolve(false);
  running ||= (async () => {
    clearTimeout(timer); const before = bad;
    try { await (navigator.locks ? navigator.locks.request('fp-sync', round) : round()); bad = ''; wait = 0; } catch (e) {
      if (e instanceof ServerError && e.code === 'removed') { bad = 'removed'; await commit({ device: [{ ...me(), state: 'removed' }] }); } else { bad = e instanceof ServerError ? 'server' : 'offline'; wait = Math.min(300, (wait || 15) * 2); console.info('sync:', e.message); }
    }
    running = null; tell(); if (before !== bad) refresh();
    if (linked() && bad !== 'removed') timer = setTimeout(sync, (bad ? wait : 45) * 1000);
    return !bad;
  })();
  return running;
}
export function start() {
  if (!configured()) return;
  onCommit(() => { if (db.outbox.size && !running && !bad) { clearTimeout(timer); timer = setTimeout(sync, 1500); } });
  addEventListener('online', () => { bad = ''; sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && bad !== 'removed') sync(); });
  sync();
}

/* ---------- subscription ---------- */
const over = c => Math.max(Date.now(), c.now || 0) - c.ends;
/** Stops a new sale when the shop has no valid subscription. Everything else stays open: the data belongs to the shop. */
export function maySell() {
  const c = me(); if (!c) return;
  if (c.state === 'removed') fail(t('This device was removed from the shop account. Connect it again in Settings.'));
  if (c.blocked) fail(t('This shop is blocked. Contact FAST POS.'));
  if (over(c) > 3 * DAY) fail(t('The subscription ended on {x}. Renew it to sell again.', { x: dayKey(c.ends) }));
}
export function notice() {
  const c = me(); if (!c) return '';
  if (c.state === 'removed') return t('This device was removed from the shop account. Connect it again in Settings.');
  if (c.blocked) return t('This shop is blocked. Contact FAST POS.');
  const d = over(c);
  if (d > 3 * DAY) return t('The subscription ended on {x}. Renew it to sell again.', { x: dayKey(c.ends) });
  if (d > 0) return t('The subscription has ended. Selling stops on {x}.', { x: dayKey(c.ends + 3 * DAY) });
  if (d > -7 * DAY && isAdmin()) return c.plan === 'trial' ? t('The free trial ends on {x}.', { x: dayKey(c.ends) }) : t('The subscription ends on {x}.', { x: dayKey(c.ends) });
  if (db.outbox.size && Date.now() - (c.synced || 0) > 2 * DAY) return t('This device has not reached the server since {x}. Check the internet.', { x: when(c.synced || c.at) });
  return '';
}
/** Small sign in the top bar: is everything on the server? */
export const badge = () => { if (!linked()) return ''; const n = db.outbox.size, l = bad ? t('Offline. {n} changes are waiting.', { n }) : n ? t('Sending {n} changes', { n }) : t('Everything is saved online'); return html`<button type="button" class="ibtn cloud ${bad ? 'bad' : ''}" data-act="syncNow" aria-label="${l}" title="${l}">${icon('cloud')}${n ? html`<i>${n > 99 ? '99+' : n}</i>` : ''}</button>`; };
actions.syncNow = async () => { bad = ''; toast(await sync() ? t('Everything is saved online') : t('The server could not be reached. Check the internet and try again.'), bad ? 'bad' : ''); };

/* ---------- account forms, used at first start and in Settings ---------- */
let after = () => {}, making = false;
const emailField = () => field(t('Email'), 'email', session.email, { type: 'email', required: true, max: 120, attrs: 'autocapitalize="none" spellcheck="false"' });
export const accountForm = (then, create = false) => { after = then; making = create; return html`<form data-form="account">${emailField()}${field(t('Password'), 'password', '', { type: 'password', required: true, max: 72, attrs: 'minlength="8"', hint: create ? t('At least 8 characters.') : '' })}
  <div class="acts">${create ? html`<button type="button" class="link" data-act="acMode">${t('I already have an account')}</button><button class="btn go">${t('Create account')}</button>` : html`<button type="button" class="link" data-act="acForgot">${t('Forgot password?')}</button><button type="button" class="btn" data-act="acMode">${t('Create account')}</button><button class="btn go">${t('Sign in')}</button>`}</div></form>`; };
actions.acMode = el => { const f = el.closest('form'); f.outerHTML = accountForm(after, !making).toString(); };
forms.account = async v => {
  const email = v.email.trim().toLowerCase(); if (v.password.length < 8) fail(t('At least 8 characters.'));
  if (making && !await signUp(email, v.password)) return modal(t('Check your email'), html`<p>${t('We sent a link to {x}. Open it to finish making the account.', { x: email })}</p>`, { size: 'sm' });
  if (!making) await signInEmail(email, v.password);
  session.email = email; await after();
};
actions.acForgot = () => modal(t('Forgot password?'), html`<form data-form="forgot">${emailField()}<div class="acts"><button class="btn go">${t('Send the link')}</button></div></form>`, { size: 'sm' });
forms.forgot = async v => { await forgot(v.email.trim().toLowerCase()); closeAll(); toast(t('If this email has an account, a link is on its way.')); };
export const askPassword = () => modal(t('New password'), html`<form data-form="newPw">${field(t('New password'), 'password', '', { type: 'password', required: true, max: 72, attrs: 'minlength="8"', hint: t('At least 8 characters.') })}<div class="acts"><button class="btn go">${t('Save')}</button></div></form>`, { size: 'sm' });
forms.newPw = async v => { if (v.password.length < 8) fail(t('At least 8 characters.')); await newPassword(v.password); closeAll(); toast(t('The password was changed')); };

/* ---------- linking ---------- */
const deviceName = () => { const u = navigator.userAgent; return `${/iPad/.test(u) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Linux'}, ${/Edg\//.test(u) ? 'Edge' : /Firefox/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : 'Safari'}`; };
export const account = () => ask(() => rpc('my_account'));
const link = async id => { const r = await ask(() => rpc('link_till', { shop: id, label: deviceName() })); return { id: 'cloud', shop: id, key: r.key, till: r.till, seq: 0, ...pick(r), at: Date.now(), state: '' }; };
/** Puts the shop on this device online as a new shop of the signed-in account. The id is kept, so a second try does not make a second shop. */
export async function putOnline(name) {
  const id = localStorage.getItem('fp-newshop') || uid(); localStorage.setItem('fp-newshop', id);
  await ask(() => rpc('create_shop', { shop: id, shop_name: name }));
  await queueAll(await link(id)); localStorage.removeItem('fp-newshop'); return sync();
}
/** Fills this device with a shop that is already online. */
export async function openShop(id) {
  const c = await link(id); await replaceAll({}, { device: false }); localStorage.removeItem('fp-cart'); signOut();
  await commit({ device: [c] }); await sync();
  if (!shop()) { await commit({}, { device: ['cloud'] }); fail(bad ? t('The server could not be reached. Check the internet and try again.') : t('This shop has no data yet. Finish setting it up on the first device.')); }
}
export const shopList = l => html`<div class="picks">${l.map(s => html`<button type="button" data-act="openShop" data-id="${s.id}"><b dir="auto">${s.name}</b><span>${s.blocked ? t('Blocked') : s.open ? t('Until {x}', { x: dayKey(s.ends) }) : t('Ended on {x}', { x: dayKey(s.ends) })}</span></button>`)}</div>`;

/* ---------- Settings ---------- */
const PLAN = c => (c.plan === 'trial' ? t('Free trial') : t('Paid'));
export function section() {
  if (!configured()) return '';
  const c = me();
  if (!c) return html`<section><h2>${t('Online account')}</h2><p>${shop().demo ? t('The demo shop stays on this device. Erase it to make your own shop.') : t('Keep the shop on the server too, and sell from more than one device.')}</p>${shop().demo ? '' : html`<button type="button" class="btn go" data-act="goOnline">${icon('cloud')}${t('Put this shop online')}</button>`}</section>`;
  return html`<section><h2>${t('Online account')}</h2><dl class="sum"><div><dt>${t('This device')}</dt><dd>${t('Till {n}', { n: c.till })}</dd></div><div><dt>${t('Last saved online')}</dt><dd>${c.synced ? when(c.synced) : '—'}</dd></div><div><dt>${t('Waiting to be sent')}</dt><dd>${db.outbox.size}</dd></div>
    <div><dt>${t('Subscription')}</dt><dd>${c.blocked ? t('Blocked') : `${PLAN(c)}, ${over(c) > 0 ? t('Ended on {x}', { x: dayKey(c.ends) }) : t('Until {x}', { x: dayKey(c.ends) })}`}</dd></div></dl>
    <div class="row"><button type="button" class="btn go" data-act="renew">${t('Renew')}</button><button type="button" class="btn" data-act="syncNow">${icon('cloud')}${t('Send now')}</button><button type="button" class="btn" data-act="devices">${icon('store')}${t('Devices')}</button></div></section>`;
}
actions.goOnline = () => { needAdmin(); closeAll(); modal(t('Put this shop online'), session.token ? html`<p>${session.email}</p><button type="button" class="btn go" data-act="goOnline2">${t('Put this shop online')}</button>` : accountForm(actions.goOnline2, true), { size: 'sm' }); };
actions.goOnline2 = async () => { needAdmin(); await putOnline(shop().name); closeAll(); refresh(); toast(db.outbox.size ? t('The shop is online. The rest is being sent.') : t('Everything is saved online')); };
actions.renew = async () => {
  const p = await ask(() => rpc('platform_info', {}, bare)), n = String(p.contact || '').replace(/\D/g, ''), c = me();
  modal(t('Renew'), html`${p.month || p.year ? html`<dl class="sum">${p.month ? html`<div><dt>${t('One month')}</dt><dd>SAR ${fmt(p.month)}</dd></div>` : ''}${p.year ? html`<div><dt>${t('One year')}</dt><dd>SAR ${fmt(p.year)}</dd></div>` : ''}</dl>` : ''}
    <p>${n ? t('Send a message to pay. Your subscription is extended as soon as the payment is confirmed.') : t('Contact FAST POS to pay. Your subscription is extended as soon as the payment is confirmed.')}</p>${n ? html`<a class="btn go" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(`FAST POS\n${shop().name}\n${c.shop}`)}">${icon('phone')}WhatsApp</a>` : ''}`, { size: 'sm' });
};
actions.devices = async () => {
  needAdmin(); closeAll();
  if (!session.token) return modal(t('Sign in'), accountForm(actions.devices), { size: 'sm' });
  const s = (await account()).shops.find(x => x.id === me().shop); if (!s) { session.token = ''; fail(t('This account does not own this shop. Sign in with the account that made it.')); }
  modal(t('Devices'), html`${table([[t('Till')], [t('Device')], [t('Last seen')], ['']], s.tills.map(d => html`<tr><td>${d.n}</td><td>${d.label}${d.n === me().till ? html` <span class="tag">${t('This device')}</span>` : ''}</td><td>${when(d.seen)}</td><td class="r">${d.n === me().till ? '' : html`<button type="button" class="link" data-act="rmTill" data-n="${d.n}">${t('Remove')}</button>`}</td></tr>`))}
    <p class="mut">${t('To add a device, open FAST POS on it and sign in with {x}.', { x: session.email })}</p>`);
};
actions.rmTill = async el => {
  if (!await confirmBox(t('Remove till {n}?', { n: el.dataset.n }), t('It can no longer sell or see new data. Sales it has not sent yet will be lost, so let it finish first.'), t('Remove'))) return;
  await ask(() => rpc('remove_till', { shop: me().shop, num: Number(el.dataset.n) })); await actions.devices();
};
